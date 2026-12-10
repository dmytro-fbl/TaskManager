using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.GraphQL.Mutations;
using TaskManager.API.Models;
using TaskManager.API.Repositories;
using TaskManager.API.Services;
using TaskManager.API.Utils;

namespace TaskManager.Tests.GraphQL;

public class AuthMutationsTests
{
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<ITokenService> _tokenServiceMock = new();
    private readonly AuthMutations _sut = new();

    [Fact]
    public async Task RefreshTokenAsync_RotatesTokens_WhenValidAndActive()
    {
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "user@test.com",
            IsActive = true,
            RefreshToken = RefreshTokenHasher.Hash("old-refresh"),
            RefreshTokenExpiryTime = DateTime.UtcNow.AddDays(1)
        };

        _userRepoMock.Setup(r => r.GetUserByEmail("user@test.com")).ReturnsAsync(user);
        _tokenServiceMock.Setup(t => t.CreateToken(user)).Returns("new-access");
        _tokenServiceMock.Setup(t => t.GenerateRefreshToken()).Returns("new-refresh");
        _userRepoMock.Setup(r => r.TryRotateRefreshTokenAsync(
                user.Id,
                RefreshTokenHasher.Hash("old-refresh"),
                RefreshTokenHasher.Hash("new-refresh"),
                It.IsAny<DateTime>()))
            .ReturnsAsync(true);

        var payload = await _sut.RefreshTokenAsync(
            "user@test.com",
            "old-refresh",
            _userRepoMock.Object,
            _tokenServiceMock.Object);

        Assert.Equal("new-access", payload.AccessToken);
        Assert.Equal("new-refresh", payload.RefreshToken);
        _userRepoMock.Verify(
            r => r.TryRotateRefreshTokenAsync(
                user.Id,
                RefreshTokenHasher.Hash("old-refresh"),
                RefreshTokenHasher.Hash("new-refresh"),
                It.IsAny<DateTime>()),
            Times.Once);
    }

    [Fact]
    public async Task RefreshTokenAsync_Throws_WhenConcurrentRotationAlreadyConsumedToken()
    {
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "user@test.com",
            IsActive = true,
            RefreshToken = RefreshTokenHasher.Hash("old-refresh"),
            RefreshTokenExpiryTime = DateTime.UtcNow.AddDays(1)
        };

        _userRepoMock.Setup(r => r.GetUserByEmail("user@test.com")).ReturnsAsync(user);
        _tokenServiceMock.Setup(t => t.CreateToken(user)).Returns("new-access");
        _tokenServiceMock.Setup(t => t.GenerateRefreshToken()).Returns("new-refresh");
        _userRepoMock.Setup(r => r.TryRotateRefreshTokenAsync(
                user.Id,
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<DateTime>()))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.RefreshTokenAsync(
            "user@test.com",
            "old-refresh",
            _userRepoMock.Object,
            _tokenServiceMock.Object));
    }

    [Fact]
    public async Task RefreshTokenAsync_Throws_WhenTokenInvalidOrExpiredOrUserInactive()
    {
        var activeUser = new User
        {
            Id = Guid.NewGuid(),
            Email = "u@test.com",
            IsActive = true,
            RefreshToken = RefreshTokenHasher.Hash("valid-rt"),
            RefreshTokenExpiryTime = DateTime.UtcNow.AddDays(1)
        };
        _userRepoMock.Setup(r => r.GetUserByEmail("u@test.com")).ReturnsAsync(activeUser);

        // Wrong token
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.RefreshTokenAsync("u@test.com", "wrong-rt", _userRepoMock.Object, _tokenServiceMock.Object));

        // Inactive user
        activeUser.IsActive = false;
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.RefreshTokenAsync("u@test.com", "valid-rt", _userRepoMock.Object, _tokenServiceMock.Object));

        // Expired token
        activeUser.IsActive = true;
        activeUser.RefreshTokenExpiryTime = DateTime.UtcNow.AddMinutes(-1);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.RefreshTokenAsync("u@test.com", "valid-rt", _userRepoMock.Object, _tokenServiceMock.Object));
    }

    [Fact]
    public async Task LogoutAsync_ClearsRefreshTokenAndThrowsWhenUnauthenticated()
    {
        var userId = Guid.NewGuid();
        var principal = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.ToString())]));

        var result = await _sut.LogoutAsync(principal, _userRepoMock.Object);

        Assert.True(result);
        _userRepoMock.Verify(r => r.UpdateRefreshTokenAsync(userId, null, null), Times.Once);

        var emptyPrincipal = new ClaimsPrincipal(new ClaimsIdentity());
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LogoutAsync(emptyPrincipal, _userRepoMock.Object));
    }
}
