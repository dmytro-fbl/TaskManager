using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.DTOs.Tasks;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.API.GraphQL.Queries
{
    [ExtendObjectType(OperationTypeNames.Query)]
    public class TaskQuery
    {
        [Authorize]
        public async Task<IEnumerable<TaskItem>> GetProjectTasksAsync(
            Guid projectId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await taskRepository.GetProjectTasksAsync(projectId);
        }

        [Authorize]
        public async Task<TaskItem?> GetTaskAsync(
            Guid id,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await taskRepository.GetTaskByIdAsync(id);
        }

        [Authorize]
        public async Task<IEnumerable<TaskAssignment>> GetTaskAssignmentsAsync(
            Guid taskId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureCurrentUserAsync(claimsPrincipal);

            var task = await taskRepository.GetTaskByIdAsync(taskId);
            if (task == null)
            {
                throw new GraphQLException("Завдання не знайдено.");
            }

            return await taskRepository.GetTaskAssignmentsAsync(taskId);
        }

        [Authorize]
        public async Task<IEnumerable<WorkLogDTO>> GetTaskWorklogsAsync(
            Guid taskId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureCurrentUserAsync(claimsPrincipal);

            var task = await taskRepository.GetTaskByIdAsync(taskId);
            if (task == null)
            {
                throw new GraphQLException("Завдання не знайдено.");
            }

            return await taskRepository.GetTaskWorkLogsAsync(taskId);
        }
    }
}