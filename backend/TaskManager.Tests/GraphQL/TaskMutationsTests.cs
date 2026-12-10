using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.DTOs.Tasks;
using TaskManager.API.GraphQL.Mutations.Projects;
using TaskManager.API.Models;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.GraphQL;

public class TaskMutationsTests
{
    private readonly Mock<ITaskRepository> _taskRepoMock = new();
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();
    private readonly TaskMutations _sut = new();

    private static ClaimsPrincipal Principal() => new(new ClaimsIdentity());

    [Fact]
    public async Task CreateTaskAsync_Throws_WhenNonMemberOrInvalidPriorityOrInvalidStatus()
    {
        var userId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var statusId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = userId, IsAdmin = false, IsActive = true });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });

        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(false);
        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateTaskAsync(
            new CreateTaskInput { ProjectId = projectId, StatusId = statusId, Title = "Task" },
            Principal(), _taskRepoMock.Object, _membershipRepoMock.Object, _userRepoMock.Object, _accessServiceMock.Object));

        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateTaskAsync(
            new CreateTaskInput { ProjectId = projectId, StatusId = statusId, Title = "Task", Priority = "urgent" },
            Principal(), _taskRepoMock.Object, _membershipRepoMock.Object, _userRepoMock.Object, _accessServiceMock.Object));

        _taskRepoMock.Setup(r => r.IsProjectStatusAsync(projectId, statusId)).ReturnsAsync(false);
        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateTaskAsync(
            new CreateTaskInput { ProjectId = projectId, StatusId = statusId, Title = "Task", Priority = "high" },
            Principal(), _taskRepoMock.Object, _membershipRepoMock.Object, _userRepoMock.Object, _accessServiceMock.Object));
    }

    [Fact]
    public async Task LogWork_ValidatesHoursAndSavesWorklog()
    {
        var userId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.LogWork(
            new WorkLogInput { TaskId = taskId, HoursSpent = 0 },
            Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object));

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = userId, IsActive = true });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        _taskRepoMock.Setup(r => r.AddWorkLogAsync(userId, It.IsAny<WorkLogInput>())).ReturnsAsync(true);

        var ok = await _sut.LogWork(
            new WorkLogInput { TaskId = taskId, HoursSpent = 2.5m, Comment = "Worked" },
            Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object);

        Assert.True(ok);
    }

    [Fact]
    public async Task UpdateWorkLog_Throws_WhenEditingAnotherUsersWorklog()
    {
        var callerId = Guid.NewGuid();
        var workLogId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = callerId, IsActive = true });
        _taskRepoMock.Setup(r => r.GetWorkLogByIdAsync(workLogId))
            .ReturnsAsync(new WorkLogDTO { Id = workLogId, TaskId = taskId, UserId = Guid.NewGuid() });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, callerId))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateWorkLog(
            new UpdateWorkLogInput { WorkLogId = workLogId, HoursSpent = 1m },
            Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object));
    }

    [Fact]
    public async Task UpdateAndDeleteWorkLog_Throw_WhenCallerIsNoLongerProjectMember()
    {
        var callerId = Guid.NewGuid();
        var workLogId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = callerId, IsAdmin = false, IsActive = true });
        _taskRepoMock.Setup(r => r.GetWorkLogByIdAsync(workLogId))
            .ReturnsAsync(new WorkLogDTO { Id = workLogId, TaskId = taskId, UserId = callerId });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, callerId))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateWorkLog(
            new UpdateWorkLogInput { WorkLogId = workLogId, HoursSpent = 2m },
            Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object));

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.DeleteWorkLog(
            workLogId, Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object));
    }

    [Fact]
    public async Task DeleteTaskAsync_Throws_WhenTaskHasWorkLogs()
    {
        var userId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = userId, IsActive = true });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        _taskRepoMock.Setup(r => r.HasWorkLogsAsync(taskId)).ReturnsAsync(true);

        var ex = await Assert.ThrowsAsync<GraphQLException>(() => _sut.DeleteTaskAsync(
            taskId, Principal(), _taskRepoMock.Object, _userRepoMock.Object, _membershipRepoMock.Object, _accessServiceMock.Object));

        Assert.Contains("залоговано години", ex.Message);
    }
}
