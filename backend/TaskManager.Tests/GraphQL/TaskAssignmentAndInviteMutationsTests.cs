using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.GraphQL.Mutations.Projects;
using TaskManager.API.GraphQL.Mutations.Tasks;
using TaskManager.API.Models;
using TaskManager.API.Models.Constants;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.GraphQL;

public class TaskAssignmentAndInviteMutationsTests
{
    private readonly Mock<ITaskRepository> _taskRepoMock = new();
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();

    private static ClaimsPrincipal Principal() => new(new ClaimsIdentity());

    [Fact]
    public async Task AssignUserToTaskAsync_RejectsContributorAndAssignsWhenManager()
    {
        var sut = new TaskAssignmentMutations();
        var managerId = Guid.NewGuid();
        var assigneeId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var roleId = Guid.NewGuid();

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = managerId, IsAdmin = false, IsActive = true });

        _membershipRepoMock.Setup(m => m.GetUserProjectRoleAsync(projectId, managerId))
            .ReturnsAsync(ProjectRoles.Contributor);
        await Assert.ThrowsAsync<GraphQLException>(() => sut.AssignUserToTaskAsync(
            taskId, assigneeId, 4m, roleId, Principal(),
            _taskRepoMock.Object, _membershipRepoMock.Object, _userRepoMock.Object, _accessServiceMock.Object));

        _membershipRepoMock.Setup(m => m.GetUserProjectRoleAsync(projectId, managerId))
            .ReturnsAsync(ProjectRoles.Manager);
        _userRepoMock.Setup(u => u.GetUserByIdAsync(assigneeId))
            .ReturnsAsync(new User { Id = assigneeId, IsActive = true });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, assigneeId)).ReturnsAsync(true);
        _taskRepoMock.Setup(r => r.IsRoleInProjectAsync(projectId, roleId)).ReturnsAsync(true);
        _taskRepoMock.Setup(r => r.AddTaskAssignmentAsync(It.IsAny<TaskAssignment>())).ReturnsAsync(true);

        var ok = await sut.AssignUserToTaskAsync(
            taskId, assigneeId, 4m, roleId, Principal(),
            _taskRepoMock.Object, _membershipRepoMock.Object, _userRepoMock.Object, _accessServiceMock.Object);

        Assert.True(ok);
    }

    [Fact]
    public async Task InviteExistingUserToProjectAsync_ValidatesRoleAndNormalizesEmail()
    {
        var sut = new ProjectInviteMutations();
        var inviterId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var roleLabelId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(
                It.IsAny<ClaimsPrincipal>(), projectId, null, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = inviterId, IsActive = true });

        // Role outside project throws
        _taskRepoMock.Setup(r => r.IsRoleInProjectAsync(projectId, roleLabelId)).ReturnsAsync(false);
        await Assert.ThrowsAsync<GraphQLException>(() => sut.InviteExistingUserToProjectAsync(
            projectId, "User@Corp.UA", ProjectRoles.Contributor, roleLabelId,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal()));

        // Valid role normalizes email
        _taskRepoMock.Setup(r => r.IsRoleInProjectAsync(projectId, roleLabelId)).ReturnsAsync(true);
        _membershipRepoMock.Setup(m => m.CreateProjectInvitationForExistingUserAsync(
                projectId, "user@corp.ua", ProjectRoles.Contributor, inviterId, roleLabelId))
            .ReturnsAsync(true);

        var ok = await sut.InviteExistingUserToProjectAsync(
            projectId, "  User@Corp.UA  ", "", roleLabelId,
            _membershipRepoMock.Object, _taskRepoMock.Object, _accessServiceMock.Object, Principal());

        Assert.True(ok);
    }
}
