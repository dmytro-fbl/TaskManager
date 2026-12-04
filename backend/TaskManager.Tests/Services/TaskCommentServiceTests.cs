using HotChocolate;
using Moq;
using TaskManager.API.DTOs.Tasks.Comments;
using TaskManager.API.Models;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Models.TasksTables.Comments;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.CommentsRepository;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.Services;

public partial class TaskCommentServiceTests
{
    private readonly Mock<ITaskCommentsRepository> _commentRepoMock = new();
    private readonly Mock<ITaskRepository> _taskRepoMock = new();
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly Mock<IUserRepository> _userRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();
    private readonly TaskCommentService _sut;

    public TaskCommentServiceTests()
    {
        _sut = new TaskCommentService(
            _commentRepoMock.Object,
            _taskRepoMock.Object,
            _membershipRepoMock.Object,
            _userRepoMock.Object,
            _accessServiceMock.Object);
    }

    [Fact]
    public async Task GetCommentsByTaskIdAsync_AllowsActiveNonMemberForViewerReadAccess()
    {
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var viewerId = Guid.NewGuid();
        var expected = new[] { new TaskComment { Id = Guid.NewGuid(), TaskId = taskId, Body = "Hello" } };

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(viewerId))
            .ReturnsAsync(new User { Id = viewerId, IsActive = true, IsAdmin = false });
        _commentRepoMock.Setup(r => r.GetByTaskIdAsync(taskId)).ReturnsAsync(expected);

        var result = await _sut.GetCommentsByTaskIdAsync(taskId, viewerId);

        Assert.Single(result);
        _membershipRepoMock.Verify(r => r.IsUserInProjectAsync(It.IsAny<Guid>(), It.IsAny<Guid>()), Times.Never);
    }

    [Fact]
    public async Task GetCommentsByTaskIdAsync_Throws_WhenUserIsDeactivated()
    {
        var taskId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = Guid.NewGuid() });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsActive = false });

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.GetCommentsByTaskIdAsync(taskId, userId));
    }

    [Fact]
    public async Task CreateCommentAsync_TrimsBodyAndCreatesComment_WhenMemberAndNotArchived()
    {
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var commentId = Guid.NewGuid();

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsActive = true });
        _membershipRepoMock.Setup(r => r.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _commentRepoMock.Setup(r => r.CreateAsync(It.IsAny<TaskComment>())).ReturnsAsync(commentId);
        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, TaskId = taskId, AuthorId = userId, Body = "Trimmed" });

        var result = await _sut.CreateCommentAsync(new CreateTaskCommentInput
        {
            TaskId = taskId,
            Body = "  Trimmed  "
        }, userId);

        Assert.Equal("Trimmed", result.Body);
        _commentRepoMock.Verify(r => r.CreateAsync(It.Is<TaskComment>(c => c.Body == "Trimmed" && c.AuthorId == userId)), Times.Once);
    }

    [Fact]
    public async Task CreateCommentAsync_Throws_WhenNonMemberOrEmptyOrForeignParent()
    {
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var userId = Guid.NewGuid();

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(userId))
            .ReturnsAsync(new User { Id = userId, IsActive = true, IsAdmin = false });

        // Non-member rejected
        _membershipRepoMock.Setup(r => r.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(false);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CreateCommentAsync(new CreateTaskCommentInput { TaskId = taskId, Body = "Hi" }, userId));

        // Member with empty body rejected
        _membershipRepoMock.Setup(r => r.IsUserInProjectAsync(projectId, userId)).ReturnsAsync(true);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CreateCommentAsync(new CreateTaskCommentInput { TaskId = taskId, Body = "   " }, userId));

        // Parent comment belonging to different task rejected
        var parentId = Guid.NewGuid();
        _commentRepoMock.Setup(r => r.GetByIdAsync(parentId))
            .ReturnsAsync(new TaskComment { Id = parentId, TaskId = Guid.NewGuid() });
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.CreateCommentAsync(new CreateTaskCommentInput { TaskId = taskId, ParentCommentId = parentId, Body = "Reply" }, userId));
    }
}
