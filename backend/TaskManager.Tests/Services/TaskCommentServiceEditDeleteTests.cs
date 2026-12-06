using HotChocolate;
using Moq;
using TaskManager.API.DTOs.Tasks.Comments;
using TaskManager.API.Models;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Models.TasksTables.Comments;

namespace TaskManager.Tests.Services;

public partial class TaskCommentServiceTests
{
    [Fact]
    public async Task UpdateCommentAsync_UpdatesBody_WhenAuthorOrAdmin()
    {
        var commentId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var authorId = Guid.NewGuid();
        var adminId = Guid.NewGuid();

        var existing = new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, Body = "Old", IsDeleted = false };
        var updated = new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, Body = "Updated", IsEdited = true };

        _commentRepoMock.SetupSequence(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(existing)
            .ReturnsAsync(updated)
            .ReturnsAsync(existing)
            .ReturnsAsync(updated);

        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(authorId))
            .ReturnsAsync(new User { Id = authorId, IsAdmin = false, IsActive = true });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(adminId))
            .ReturnsAsync(new User { Id = adminId, IsAdmin = true, IsActive = true });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, authorId))
            .ReturnsAsync(true);

        var byAuthor = await _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = " Updated " }, authorId);
        var byAdmin = await _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Updated" }, adminId);

        Assert.Equal("Updated", byAuthor.Body);
        Assert.Equal("Updated", byAdmin.Body);
        _commentRepoMock.Verify(r => r.UpdateAsync(commentId, "Updated"), Times.Exactly(2));
    }

    [Fact]
    public async Task UpdateCommentAsync_Throws_WhenDeletedOrUnauthorizedOrBlank()
    {
        var commentId = Guid.NewGuid();
        var authorId = Guid.NewGuid();
        var strangerId = Guid.NewGuid();

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "   " }, authorId));

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, AuthorId = authorId, IsDeleted = true });
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "New" }, authorId));

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, TaskId = Guid.NewGuid(), AuthorId = authorId, IsDeleted = false });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(strangerId))
            .ReturnsAsync(new User { Id = strangerId, IsAdmin = false });
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Hack" }, strangerId));
    }

    [Fact]
    public async Task DeleteCommentAsync_Deletes_WhenAuthorAndThrowsWhenAlreadyDeletedOrUnauthorized()
    {
        var commentId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var authorId = Guid.NewGuid();
        var strangerId = Guid.NewGuid();

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, IsDeleted = false });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId))
            .ReturnsAsync(new Project { Id = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(strangerId))
            .ReturnsAsync(new User { Id = strangerId, IsAdmin = false, IsActive = true });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(authorId))
            .ReturnsAsync(new User { Id = authorId, IsAdmin = false, IsActive = true });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, authorId))
            .ReturnsAsync(true);
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, strangerId))
            .ReturnsAsync(true);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, strangerId));

        await _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, authorId);
        _commentRepoMock.Verify(r => r.DeleteAsync(commentId), Times.Once);

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, IsDeleted = true });
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, authorId));
    }

    [Fact]
    public async Task UpdateAndDeleteCommentAsync_Throw_WhenAuthorOrAdminIsDeactivated()
    {
        var commentId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var authorId = Guid.NewGuid();
        var adminId = Guid.NewGuid();

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, Body = "Old", IsDeleted = false });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(authorId))
            .ReturnsAsync(new User { Id = authorId, IsAdmin = false, IsActive = false });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(adminId))
            .ReturnsAsync(new User { Id = adminId, IsAdmin = true, IsActive = false });

        var exAuthorEdit = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Edited" }, authorId));
        var exAuthorDelete = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, authorId));
        var exAdminEdit = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Edited" }, adminId));
        var exAdminDelete = await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, adminId));

        Assert.Contains("деактивовано", exAuthorEdit.Message);
        Assert.Contains("деактивовано", exAuthorDelete.Message);
        Assert.Contains("деактивовано", exAdminEdit.Message);
        Assert.Contains("деактивовано", exAdminDelete.Message);
        _commentRepoMock.Verify(r => r.UpdateAsync(It.IsAny<Guid>(), It.IsAny<string>()), Times.Never);
        _commentRepoMock.Verify(r => r.DeleteAsync(It.IsAny<Guid>()), Times.Never);
    }

    [Fact]
    public async Task UpdateAndDeleteCommentAsync_Throw_WhenAuthorRemovedFromProjectOrTaskMissing()
    {
        var commentId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var authorId = Guid.NewGuid();

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId))
            .ReturnsAsync(new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, Body = "Old", IsDeleted = false });
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(authorId))
            .ReturnsAsync(new User { Id = authorId, IsAdmin = false, IsActive = true });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, authorId))
            .ReturnsAsync(false);

        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Edited" }, authorId));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, authorId));

        // Missing task must also throw instead of skipping archive check
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId))
            .ReturnsAsync((TaskItem?)null);
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "Edited" }, authorId));
        await Assert.ThrowsAsync<GraphQLException>(() =>
            _sut.DeleteCommentAsync(new DeleteTaskCommentInput { CommentId = commentId }, authorId));
    }

    [Fact]
    public async Task UpdateCommentAsync_SkipsRepositoryWrite_WhenBodyIsUnchanged()
    {
        var commentId = Guid.NewGuid();
        var taskId = Guid.NewGuid();
        var projectId = Guid.NewGuid();
        var authorId = Guid.NewGuid();

        var existing = new TaskComment { Id = commentId, TaskId = taskId, AuthorId = authorId, Body = "Same text", IsDeleted = false };

        _commentRepoMock.Setup(r => r.GetByIdAsync(commentId)).ReturnsAsync(existing);
        _taskRepoMock.Setup(r => r.GetTaskByIdAsync(taskId)).ReturnsAsync(new TaskItem { Id = taskId, ProjectId = projectId });
        _userRepoMock.Setup(r => r.GetUserByIdAsync(authorId)).ReturnsAsync(new User { Id = authorId, IsActive = true });
        _membershipRepoMock.Setup(m => m.IsUserInProjectAsync(projectId, authorId)).ReturnsAsync(true);
        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId)).ReturnsAsync(new Project { Id = projectId });

        var result = await _sut.UpdateCommentAsync(new UpdateTaskCommentInput { CommentId = commentId, Body = "  Same text  " }, authorId);

        Assert.Same(existing, result);
        _commentRepoMock.Verify(r => r.UpdateAsync(It.IsAny<Guid>(), It.IsAny<string>()), Times.Never);
    }
}
