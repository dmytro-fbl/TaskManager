using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.Models;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.Services;

public partial class AccessServiceTests
{
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<IProjectRepository> _projectRepoMock = new();
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly AccessService _sut;

    public AccessServiceTests()
    {
        _sut = new AccessService(
            _userRepoMock.Object,
            _projectRepoMock.Object,
            _membershipRepoMock.Object);
    }

    private static ClaimsPrincipal CreatePrincipal(Guid userId) =>
        new(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.ToString())]));

    [Fact]
    public async Task EnsureCurrentUserAsync_ReturnsUser_WhenActiveUserExists()
    {
        var userId = Guid.NewGuid();
        var user = new User { Id = userId, Name = "Active", IsActive = true };
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId)).ReturnsAsync(user);

        var result = await _sut.EnsureCurrentUserAsync(CreatePrincipal(userId));
        var secondResult = await _sut.EnsureCurrentUserAsync(CreatePrincipal(userId));

        Assert.Equal(userId, result.Id);
        Assert.Same(result, secondResult);
        _userRepoMock.Verify(r => r.GetUserByIdAsync(userId), Times.Once);
    }

    [Fact]
    public async Task EnsureCurrentUserAsync_Throws_WhenUserNotFound()
    {
        var userId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId)).ReturnsAsync((User?)null);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.EnsureCurrentUserAsync(CreatePrincipal(userId)));
    }

    [Fact]
    public async Task EnsureCurrentUserAsync_Throws_WhenUserIsDeactivated()
    {
        var userId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsActive = false });

        var ex = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.EnsureCurrentUserAsync(CreatePrincipal(userId)));

        Assert.Contains("деактивовано", ex.Message);
    }

    [Fact]
    public async Task EnsureAdminAsync_ReturnsAdminAndThrowsForRegularUser()
    {
        var adminId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        _userRepoMock.Setup(r => r.GetUserByIdAsync(adminId))
            .ReturnsAsync(new User { Id = adminId, IsAdmin = true, IsActive = true });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsAdmin = false, IsActive = true });

        var admin = await _sut.EnsureAdminAsync(CreatePrincipal(adminId));
        Assert.True(admin.IsAdmin);

        var ex = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.EnsureAdminAsync(CreatePrincipal(userId), "Custom denied"));
        Assert.Equal("Custom denied", ex.Message);
    }
}
