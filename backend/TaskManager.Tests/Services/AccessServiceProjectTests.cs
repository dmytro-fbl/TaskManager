using HotChocolate;
using Moq;
using TaskManager.API.Models;
using TaskManager.API.Models.Constants;
using TaskManager.API.Models.ProjectsTables;

namespace TaskManager.Tests.Services;

public partial class AccessServiceTests
{
    [Fact]
    public async Task EnsureProjectMemberAsync_AllowsAdminWithoutCheckingMembership()
    {
        var adminId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetUserByIdAsync(adminId))
            .ReturnsAsync(new User { Id = adminId, IsAdmin = true, IsActive = true });

        var result = await _sut.EnsureProjectMemberAsync(CreatePrincipal(adminId), projectId);

        Assert.Equal(adminId, result.Id);
        _membershipRepoMock.Verify(r => r.IsUserInProjectAsync(It.IsAny<Guid>(), It.IsAny<Guid>()), Times.Never);
    }

    [Fact]
    public async Task EnsureProjectMemberAsync_AllowsMemberAndDeniesNonMember()
    {
        var userId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsAdmin = false, IsActive = true });

        _membershipRepoMock.Setup(r => r.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        var member = await _sut.EnsureProjectMemberAsync(CreatePrincipal(userId), projectId);
        Assert.Equal(userId, member.Id);

        _membershipRepoMock.Setup(r => r.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(false);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.EnsureProjectMemberAsync(CreatePrincipal(userId), projectId));
    }

    [Fact]
    public async Task EnsureProjectManagerOrAdminAsync_AllowsOwnerManagerAdminAndRejectsContributor()
    {
        var userId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsAdmin = false, IsActive = true });

        // Owner allowed directly
        var ownerResult = await _sut.EnsureProjectManagerOrAdminAsync(CreatePrincipal(userId), projectId, ownerId: userId);
        Assert.Equal(userId, ownerResult.Id);

        // Manager role allowed
        _membershipRepoMock.Setup(r => r.GetUserProjectRoleAsync(projectId, userId)).ReturnsAsync(ProjectRoles.Manager);
        var managerResult = await _sut.EnsureProjectManagerOrAdminAsync(CreatePrincipal(userId), projectId);
        Assert.Equal(userId, managerResult.Id);

        // Contributor rejected
        _membershipRepoMock.Setup(r => r.GetUserProjectRoleAsync(projectId, userId)).ReturnsAsync(ProjectRoles.Contributor);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.EnsureProjectManagerOrAdminAsync(CreatePrincipal(userId), projectId));
    }

    [Theory]
    [InlineData(true, ProjectStatuses.Active)]
    [InlineData(false, ProjectStatuses.Archived)]
    public async Task EnsureProjectNotArchivedAsync_Throws_WhenArchivedByFlagOrStatus(bool isArchived, string status)
    {
        var projectId = Guid.NewGuid();
        _projectRepoMock.Setup(r => r.GetProjectMetaAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId, IsArchived = isArchived, Status = status });

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.EnsureProjectNotArchivedAsync(projectId));
        _projectRepoMock.Verify(r => r.GetProjectByIdAsync(It.IsAny<Guid>()), Times.Never);
    }

    [Fact]
    public async Task EnsureProjectNotArchivedAsync_ReturnsProject_WhenActive()
    {
        var projectId = Guid.NewGuid();
        var project = new Project { Id = projectId, Title = "Active", IsArchived = false, Status = ProjectStatuses.Active };
        _projectRepoMock.Setup(r => r.GetProjectMetaAsync(projectId)).ReturnsAsync(project);

        var result = await _sut.EnsureProjectNotArchivedAsync(projectId);

        Assert.Equal(projectId, result.Id);
    }
}
