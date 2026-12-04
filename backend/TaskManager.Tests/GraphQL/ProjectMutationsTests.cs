using System.Security.Claims;
using HotChocolate;
using Moq;
using TaskManager.API.DTOs.Projects;
using TaskManager.API.GraphQL.Mutations.Projects;
using TaskManager.API.Models;
using TaskManager.API.Models.ProjectsTables;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.Tests.GraphQL;

public class ProjectMutationsTests
{
    private readonly Mock<IProjectRepository> _projectRepoMock = new();
    private readonly Mock<IProjectMembershipRepository> _membershipRepoMock = new();
    private readonly Mock<ITaskRepository> _taskRepoMock = new();
    private readonly Mock<IAccessService> _accessServiceMock = new();
    private readonly ProjectMutations _sut = new();

    private static ClaimsPrincipal Principal() => new(new ClaimsIdentity());

    [Fact]
    public async Task CreateProjectAsync_TrimsFieldsAndCreatesProject_WhenInputValid()
    {
        var userId = Guid.NewGuid();
        var createdId = Guid.NewGuid();
        var deadline = DateTimeOffset.UtcNow.AddDays(10);

        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = userId, IsActive = true });
        _projectRepoMock.Setup(r => r.CreateProjectWithOwnerAsync(It.IsAny<Project>()))
            .ReturnsAsync(createdId);
        _projectRepoMock.Setup(r => r.GetProjectByIdAsync(createdId))
            .ReturnsAsync(new Project { Id = createdId, Title = "Alpha", OwnerId = userId });

        var result = await _sut.CreateProjectAsync(
            new CreateProjectInput("  Alpha  ", "  Desc  ", 120m, deadline),
            _projectRepoMock.Object,
            _accessServiceMock.Object,
            Principal());

        Assert.Equal("Alpha", result.Title);
        _projectRepoMock.Verify(
            r => r.CreateProjectWithOwnerAsync(It.Is<Project>(p => p.Title == "Alpha" && p.Description == "Desc" && p.BudgetCap == 120m)),
            Times.Once);
    }

    [Fact]
    public async Task CreateProjectAsync_Throws_WhenTitleShortNegativeBudgetOrPastDeadline()
    {
        _accessServiceMock.Setup(a => a.EnsureCurrentUserAsync(It.IsAny<ClaimsPrincipal>()))
            .ReturnsAsync(new User { Id = Guid.NewGuid(), IsActive = true });

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateProjectAsync(
            new CreateProjectInput("A", null, 10m, DateTimeOffset.UtcNow.AddDays(1)),
            _projectRepoMock.Object, _accessServiceMock.Object, Principal()));

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateProjectAsync(
            new CreateProjectInput("Valid", null, -5m, DateTimeOffset.UtcNow.AddDays(1)),
            _projectRepoMock.Object, _accessServiceMock.Object, Principal()));

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.CreateProjectAsync(
            new CreateProjectInput("Valid", null, 10m, DateTimeOffset.UtcNow.AddDays(-2)),
            _projectRepoMock.Object, _accessServiceMock.Object, Principal()));
    }

    [Fact]
    public async Task UpdateProjectAsync_AllowsUnchangedOldDeadlineAndRejectsNewPastDeadline()
    {
        var projectId = Guid.NewGuid();
        var oldDeadline = DateTimeOffset.UtcNow.AddDays(-5);
        var current = new Project { Id = projectId, Title = "Old", OwnerId = Guid.NewGuid(), Deadline = oldDeadline };

        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId)).ReturnsAsync(current);
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(It.IsAny<ClaimsPrincipal>(), projectId, current.OwnerId, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = current.OwnerId, IsActive = true });
        _projectRepoMock.Setup(r => r.UpdateProjectAsync(projectId, "New Title", "Note", 50m, oldDeadline))
            .ReturnsAsync(true);

        var ok = await _sut.UpdateProjectAsync(
            projectId, "  New Title  ", "  Note  ", 50m, oldDeadline,
            Principal(), _projectRepoMock.Object, _accessServiceMock.Object);
        Assert.True(ok);

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.UpdateProjectAsync(
            projectId, "New Title", null, 50m, DateTimeOffset.UtcNow.AddDays(-1),
            Principal(), _projectRepoMock.Object, _accessServiceMock.Object));
    }

    [Fact]
    public async Task RemoveProjectMemberAsync_PreventsRemovingOwnerOrMemberWithTasks()
    {
        var projectId = Guid.NewGuid();
        var ownerId = Guid.NewGuid();
        var memberId = Guid.NewGuid();
        var project = new Project { Id = projectId, OwnerId = ownerId };

        _accessServiceMock.Setup(a => a.EnsureProjectNotArchivedAsync(projectId)).ReturnsAsync(project);
        _accessServiceMock.Setup(a => a.EnsureProjectManagerOrAdminAsync(It.IsAny<ClaimsPrincipal>(), projectId, ownerId, It.IsAny<string>()))
            .ReturnsAsync(new User { Id = ownerId, IsActive = true });

        await Assert.ThrowsAsync<GraphQLException>(() => _sut.RemoveProjectMemberAsync(
            projectId, ownerId, Principal(), _membershipRepoMock.Object, _accessServiceMock.Object, _taskRepoMock.Object));

        _taskRepoMock.Setup(r => r.HasUserTasksInProjectAsync(projectId, memberId)).ReturnsAsync(true);
        await Assert.ThrowsAsync<GraphQLException>(() => _sut.RemoveProjectMemberAsync(
            projectId, memberId, Principal(), _membershipRepoMock.Object, _accessServiceMock.Object, _taskRepoMock.Object));
    }
}
