using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.GraphQL.Mutations.Projects;
using TaskManager.API.Models;
using TaskManager.API.Models.Constants;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.GraphQL;

public class ProjectRoleMutationsTests
{
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly Mock<ITaskRepository> _taskRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();
    private readonly ProjectRoleMutations _sut = new();

    private static ClaimsPrincipal Principal() => new(new ClaimsIdentity());

    [Fact]
    public async Task UpdateProjectMemberRoleAsync_RejectsRoleLabelFromAnotherProject()
    {
        var projectId = Guid.NewGuid();
        var managerId = Guid.NewGuid();
        var memberId = Guid.NewGuid();
        var foreignRoleId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = managerId, IsActive = true });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId, OwnerId = managerId });
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(
                It.IsAny<ClaimsPrincipal>(), projectId, managerId, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = managerId, IsActive = true });
        _taskRepoMock.Setup(r => r.IsRoleInProjectAsync(projectId, foreignRoleId))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateProjectMemberRoleAsync(
            projectId, memberId, ProjectRoles.Contributor, foreignRoleId,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal()));

        _membershipRepoMock.Verify(
            r => r.UpdateProjectMembershipRoleAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<Guid>()),
            Times.Never);
    }

    [Fact]
    public async Task UpdateProjectMemberRoleAsync_RejectsDemotingProjectOwner()
    {
        var projectId = Guid.NewGuid();
        var ownerId = Guid.NewGuid();
        var otherManagerId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = otherManagerId, IsActive = true });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId, OwnerId = ownerId });
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(
                It.IsAny<ClaimsPrincipal>(), projectId, ownerId, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = otherManagerId, IsActive = true });

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateProjectMemberRoleAsync(
            projectId, ownerId, ProjectRoles.Contributor, null,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal()));
    }

    [Fact]
    public async Task UpdateProjectMemberRoleAsync_AllowsSelfCustomRoleUpdate_ButRejectsSelfProjectRoleChange()
    {
        var projectId = Guid.NewGuid();
        var managerId = Guid.NewGuid();
        var ownerId = Guid.NewGuid();
        var customRoleId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = managerId, IsActive = true });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId, OwnerId = ownerId });
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(
                It.IsAny<ClaimsPrincipal>(), projectId, ownerId, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = managerId, IsActive = true });
        _membershipRepoMock.Setup(r => r.GetUserProjectRoleAsync(projectId, managerId))
            .ReturnsAsync(ProjectRoles.Manager);
        _taskRepoMock.Setup(r => r.IsRoleInProjectAsync(projectId, customRoleId))
            .ReturnsAsync(true);
        _membershipRepoMock.Setup(r => r.UpdateProjectMembershipRoleAsync(
                projectId, managerId, ProjectRoles.Manager, customRoleId, managerId))
            .ReturnsAsync(true);

        // Changing own system role (manager -> contributor) must fail
        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateProjectMemberRoleAsync(
            projectId, managerId, ProjectRoles.Contributor, customRoleId,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal()));

        // Keeping own system role while updating custom role label must succeed
        var ok = await _sut.UpdateProjectMemberRoleAsync(
            projectId, managerId, ProjectRoles.Manager, customRoleId,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal());

        Assert.True(ok);
    }
}
