using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.GraphQL.Mutations;
using TaskManager.API.Models;
using TaskManager.API.Repositories;
using TaskManager.API.Services;

namespace TaskManager.Tests.GraphQL;

public class InviteMutationsTests
{
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();
    private readonly InviteMutations _sut = new();

    private static ClaimsPrincipal Principal() => new(new ClaimsIdentity());

    [Fact]
    public async Task GenerateInviteAsync_NormalizesEmailAndRejectsInvalidEmails()
    {
        _accessServiceMock
            .Setup(a => a.EnsureAdminAsync(It.IsAny<ClaimsPrincipal>(), It.IsAny<string>()))
            .ReturnsAsync(new User { Id = Guid.NewGuid(), IsAdmin = true, IsActive = true });

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.GenerateInviteAsync("   ", false, Principal(), _userRepoMock.Object, _accessServiceMock.Object));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.GenerateInviteAsync("invalid-email", false, Principal(), _userRepoMock.Object, _accessServiceMock.Object));

        _userRepoMock.Setup(r => r.GenerateInviteAsync("new.user@corp.ua", true))
            .ReturnsAsync("secure-token");

        var token = await _sut.GenerateInviteAsync(
            "  New.User@Corp.UA  ",
            true,
            Principal(),
            _userRepoMock.Object,
            _accessServiceMock.Object);

        Assert.Equal("secure-token", token);
    }

    [Fact]
    public async Task CompleteRegistrationAsync_RejectsInvalidInputsAndInvalidTokenBeforeCompletion()
    {
        // Invalid token, name, or password (too short / too long)
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CompleteRegistrationAsync("   ", "Olena", "Secret123!", _userRepoMock.Object));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CompleteRegistrationAsync("tok", "A", "Secret123!", _userRepoMock.Object));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CompleteRegistrationAsync("tok", "Olena", "12345", _userRepoMock.Object));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CompleteRegistrationAsync("tok", "Olena", new string('a', 129), _userRepoMock.Object));

        _userRepoMock.Verify(r => r.GetEmailByInviteTokenAsync(It.IsAny<string>()), Times.Never);

        // Non-existent / expired invite token rejected before calling CompleteRegistrationAsync
        _userRepoMock.Setup(r => r.GetEmailByInviteTokenAsync("expired-token"))
            .ReturnsAsync((string?)null);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CompleteRegistrationAsync("expired-token", "Olena Koval", "Secret123!", _userRepoMock.Object));

        _userRepoMock.Verify(
            r => r.CompleteRegistrationAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()),
            Times.Never);
    }

    [Fact]
    public async Task CompleteRegistrationAsync_HashesPasswordAndCompletesWhenTokenValid()
    {
        _userRepoMock.Setup(r => r.GetEmailByInviteTokenAsync("valid-token"))
            .ReturnsAsync("olena@corp.ua");
        _userRepoMock.Setup(r => r.CompleteRegistrationAsync(
                "valid-token",
                "Olena Koval",
                It.Is<string>(h => h.StartsWith("$pbkdf2-sha512$v1$")),
                It.Is<string>(s => !string.IsNullOrWhiteSpace(s))))
            .ReturnsAsync(true);

        var ok = await _sut.CompleteRegistrationAsync(
            "  valid-token  ",
            "  Olena Koval  ",
            "Secret123!",
            _userRepoMock.Object);

        Assert.True(ok);
    }
}
