using System.Security.Cryptography;
using System.Text;
using HotChocolate;
using Moq;
using TaskManager.API.DTOs;
using TaskManager.API.Models;
using TaskManager.API.Repositories;
using TaskManager.API.Services;
using TaskManager.API.Utils;

namespace TaskManager.Tests.Services;

public class AuthServiceTests
{
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<ITokenService> _tokenServiceMock = new();
    private readonly AuthService _sut;

    public AuthServiceTests()
    {
        _sut = new AuthService(_userRepoMock.Object, _tokenServiceMock.Object);
    }

    [Fact]
    public async Task LoginAsync_ReturnsTokensAndSavesHashedRefreshToken_WhenCredentialsValid()
    {
        PasswordHasher.CreatePasswordHash("Secret123!", out var hash, out var salt);
        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = "Alice",
            Email = "alice@test.com",
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = true
        };

        _userRepoMock.Setup(r => r.GetUserByEmail("alice@test.com")).ReturnsAsync(user);
        _tokenServiceMock.Setup(t => t.CreateToken(user)).Returns("access-jwt");
        _tokenServiceMock.Setup(t => t.GenerateRefreshToken()).Returns("plain-refresh-token");

        var result = await _sut.LoginAsync(new LoginRequest { Email = "alice@test.com", Password = "Secret123!" });

        Assert.Equal("access-jwt", result.AccessToken);
        Assert.Equal("plain-refresh-token", result.RefreshToken);
        _userRepoMock.Verify(
            r => r.UpdateRefreshTokenAsync(
                user.Id,
                RefreshTokenHasher.Hash("plain-refresh-token"),
                It.Is<DateTime?>(dt => dt.HasValue && dt.Value > DateTime.UtcNow.AddDays(6))),
            Times.Once);
        _userRepoMock.Verify(r => r.UpdatePasswordHashAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task LoginAsync_Throws_WhenUserNotFoundOrMissingPassword()
    {
        _userRepoMock.Setup(r => r.GetUserByEmail("missing@test.com")).ReturnsAsync((User?)null);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LoginAsync(new LoginRequest { Email = "missing@test.com", Password = "Secret123!" }));
    }

    [Fact]
    public async Task LoginAsync_Throws_WhenUserIsInactive()
    {
        PasswordHasher.CreatePasswordHash("Secret123!", out var hash, out var salt);
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "blocked@test.com",
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = false
        };
        _userRepoMock.Setup(r => r.GetUserByEmail("blocked@test.com")).ReturnsAsync(user);

        var ex = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LoginAsync(new LoginRequest { Email = "blocked@test.com", Password = "Secret123!" }));

        Assert.Contains("активовано", ex.Message);
    }

    [Fact]
    public async Task LoginAsync_DoesNotRevealInactiveStatus_WhenPasswordIsWrong()
    {
        PasswordHasher.CreatePasswordHash("Secret123!", out var hash, out var salt);
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "blocked@test.com",
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = false
        };
        _userRepoMock.Setup(r => r.GetUserByEmail("blocked@test.com")).ReturnsAsync(user);

        var ex = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LoginAsync(new LoginRequest { Email = "  Blocked@Test.com ", Password = "WrongPassword!" }));

        Assert.Contains("Неправильний email або пароль", ex.Message);
        Assert.DoesNotContain("активовано", ex.Message);
    }

    [Fact]
    public async Task LoginAsync_RejectsOverlongPasswordWithoutQueryingRepository()
    {
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LoginAsync(new LoginRequest { Email = "alice@test.com", Password = new string('x', 129) }));

        _userRepoMock.Verify(r => r.GetUserByEmail(It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task LoginAsync_Throws_WhenPasswordIncorrect()
    {
        PasswordHasher.CreatePasswordHash("Secret123!", out var hash, out var salt);
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "alice@test.com",
            PasswordHash = hash,
            PasswordSalt = salt,
            IsActive = true
        };
        _userRepoMock.Setup(r => r.GetUserByEmail("alice@test.com")).ReturnsAsync(user);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.LoginAsync(new LoginRequest { Email = "alice@test.com", Password = "WrongPassword!" }));
    }

    [Fact]
    public async Task LoginAsync_RehashesLegacyPasswordToPbkdf2OnSuccessfulLogin()
    {
        const string password = "LegacyPassword123!";
        using var hmac = new HMACSHA512();
        var legacySalt = Convert.ToBase64String(hmac.Key);
        var legacyHash = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(password)));

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "legacy@test.com",
            PasswordHash = legacyHash,
            PasswordSalt = legacySalt,
            IsActive = true
        };

        _userRepoMock.Setup(r => r.GetUserByEmail("legacy@test.com")).ReturnsAsync(user);
        _tokenServiceMock.Setup(t => t.CreateToken(user)).Returns("jwt");
        _tokenServiceMock.Setup(t => t.GenerateRefreshToken()).Returns("rt");

        await _sut.LoginAsync(new LoginRequest { Email = "legacy@test.com", Password = password });

        _userRepoMock.Verify(
            r => r.UpdatePasswordHashAsync(
                user.Id,
                It.Is<string>(h => !PasswordHasher.NeedsRehash(h)),
                It.Is<string>(s => !string.IsNullOrWhiteSpace(s))),
            Times.Once);
    }
}
