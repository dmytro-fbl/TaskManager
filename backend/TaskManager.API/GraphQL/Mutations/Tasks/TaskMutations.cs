using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.DTOs.Tasks;
using TaskManager.API.Extensions;
using TaskManager.API.Models.Constants;
using TaskManager.API.Models.TasksTables;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.API.GraphQL.Mutations.Projects
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class TaskMutations
    {
        [Authorize]
        public async Task<TaskItem> CreateTaskAsync(
            CreateTaskInput input,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var userId = currentUser.Id;

            await accessService.EnsureProjectNotArchivedAsync(input.ProjectId);

            var hasProjectAccess = currentUser.IsAdmin ||
                await membershipRepository.IsUserInProjectAsync(
                    input.ProjectId,
                    userId
                );

            if (!hasProjectAccess)
            {
                throw new GraphQLException(
                    "У вас немає доступу до створення завдань у цьому проєкті."
                );
            }

            if (string.IsNullOrWhiteSpace(input.Title) ||
                input.Title.Trim().Length < 2 ||
                input.Title.Trim().Length > 200)
            {
                throw new GraphQLException(
                    "Назва таски має містити від 2 до 200 символів."
                );
            }

            if ((input.Notes?.Trim().Length ?? 0) > 5000)
            {
                throw new GraphQLException(
                    "Опис таски не може перевищувати 5000 символів."
                );
            }

            var priority = input.Priority.Trim().ToLowerInvariant();

            if (!TaskPriorities.Allowed.Contains(priority))
            {
                throw new GraphQLException("Невірний пріоритет таски.");
            }

            if (input.StartDate.HasValue &&
                input.DueDate.HasValue &&
                input.DueDate < input.StartDate)
            {
                throw new GraphQLException(
                    "Дата завершення не може бути раніше дати початку."
                );
            }

            var statusExists = await taskRepository.IsProjectStatusAsync(
                input.ProjectId,
                input.StatusId
            );

            if (!statusExists)
            {
                throw new GraphQLException(
                    "Обраний статус не існує в цьому проєкті."
                );
            }

            var task = new TaskItem
            {
                ProjectId = input.ProjectId,
                AuthorId = userId,
                StatusId = input.StatusId,
                Title = input.Title.Trim(),
                Notes = input.Notes?.Trim(),
                Priority = priority,
                StartDate = input.StartDate,
                DueDate = input.DueDate,
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            };

            var taskId = await taskRepository.CreateTaskAsync(task);
            var createdTask = await taskRepository.GetTaskByIdAsync(taskId);

            return createdTask
                ?? throw new GraphQLException(
                    "Таску створено, але не вдалося її отримати."
                );
        }

        [Authorize]
        public async Task<TaskItem> UpdateTaskStatusAsync(
            Guid taskId,
            Guid statusId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = currentUser.Id;

            var task = await taskRepository.GetTaskByIdAsync(taskId);

            if (task == null)
            {
                throw new GraphQLException(
                    "Таску не знайдено."
                );
            }

            await accessService.EnsureProjectNotArchivedAsync(task.ProjectId);

            var hasAccess = currentUser.IsAdmin ||
                await membershipRepository.IsUserInProjectAsync(
                    task.ProjectId,
                    currentUserId
                );

            if (!hasAccess)
            {
                throw new GraphQLException(
                    "Тільки учасники проєкту або адміністратори можуть змінювати статус завдання."
                );
            }

            var statusExists = await taskRepository.IsProjectStatusAsync(
                task.ProjectId,
                statusId
            );

            if (!statusExists)
            {
                throw new GraphQLException(
                    "Обраний статус не існує в цьому проєкті."
                );
            }

            var updated = await taskRepository.UpdateTaskStatusAsync(
                taskId,
                statusId
            );

            if (!updated)
            {
                throw new GraphQLException(
                    "Не вдалося оновити статус таски."
                );
            }

            return await taskRepository.GetTaskByIdAsync(taskId)
                ?? throw new GraphQLException(
                    "Не вдалося отримати оновлену таску."
                );
        }

        [Authorize]
        public async Task<TaskItem> UpdateTaskDetailsAsync(
            UpdateTaskInput input,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            var existingTask = await taskRepository.GetTaskByIdAsync(input.TaskId);

            if (existingTask == null)
                throw new GraphQLException("Таску не знайдено.");

            await accessService.EnsureProjectNotArchivedAsync(existingTask.ProjectId);

            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = currentUser.Id;

            var hasAccess = currentUser.IsAdmin || await membershipRepository.IsUserInProjectAsync(existingTask.ProjectId, currentUserId);

            if (!hasAccess)
                throw new GraphQLException("У вас немає доступу до редагування цієї таски.");

            if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Trim().Length < 2 || input.Title.Trim().Length > 200)
                throw new GraphQLException("Назва таски має містити від 2 до 200 символів.");

            if ((input.Notes?.Trim().Length ?? 0) > 5000)
                throw new GraphQLException("Опис таски не може перевищувати 5000 символів.");

            if (!TaskPriorities.Allowed.Contains(input.Priority.Trim()))
                throw new GraphQLException("Невірний пріоритет таски.");

            if (input.StartDate.HasValue && input.DueDate.HasValue && input.DueDate < input.StartDate)
                throw new GraphQLException("Дата завершення не може бути раніше дати початку.");

            var isUpdated = await taskRepository.UpdateTaskAsync(input);

            if (!isUpdated)
                throw new GraphQLException("Не вдалося оновити таску.");

            return await taskRepository.GetTaskByIdAsync(input.TaskId)
                   ?? throw new GraphQLException("Таска оновлена, але не вдалося отримати актуальні дані.");
        }

        [Authorize]
        public async Task<bool> LogWork(
            WorkLogInput input,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IUserRepository userRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IAccessService accessService)
        {
            if (input.HoursSpent <= 0 || input.HoursSpent > 9999.99m)
                throw new GraphQLException("Кількість годин повинна бути від 0.01 до 9999.99.");

            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = user.Id;
            
            var existingTask = await taskRepository.GetTaskByIdAsync(input.TaskId);
            if (existingTask == null)
                throw new GraphQLException("Таску не знайдено.");

            await accessService.EnsureProjectNotArchivedAsync(existingTask.ProjectId);

            var hasAccess = user.IsAdmin || await membershipRepository.IsUserInProjectAsync(existingTask.ProjectId, currentUserId);
            if (!hasAccess)
                throw new GraphQLException("У вас немає доступу до цієї таски.");

            return await taskRepository.AddWorkLogAsync(currentUserId, input);
        }

        [Authorize]
        public async Task<bool> UpdateWorkLog(
            UpdateWorkLogInput input,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IUserRepository userRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IAccessService accessService)
        {
            if (input.HoursSpent <= 0 || input.HoursSpent > 9999.99m)
                throw new GraphQLException("Кількість годин повинна бути від 0.01 до 9999.99.");

            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = user.Id;

            var worklog = await taskRepository.GetWorkLogByIdAsync(input.WorkLogId);
            if (worklog == null)
                throw new GraphQLException("Запис трекінгу часу не знайдено.");

            var task = await taskRepository.GetTaskByIdAsync(worklog.TaskId);
            if (task == null)
                throw new GraphQLException("Таску не знайдено.");

            await accessService.EnsureProjectNotArchivedAsync(task.ProjectId);

            var hasProjectAccess = user.IsAdmin || await membershipRepository.IsUserInProjectAsync(task.ProjectId, currentUserId);
            if (!hasProjectAccess)
                throw new GraphQLException("У вас немає доступу до цього проєкту.");

            if (worklog.UserId != currentUserId)
                throw new GraphQLException("Ви можете редагувати лише власний трекінг часу.");

            return await taskRepository.UpdateWorkLogAsync(input.WorkLogId, input.HoursSpent, input.Comment);
        }

        [Authorize]
        public async Task<bool> DeleteWorkLog(
            Guid workLogId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IUserRepository userRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IAccessService accessService)
        {
            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = user.Id;

            var worklog = await taskRepository.GetWorkLogByIdAsync(workLogId);
            if (worklog == null)
                throw new GraphQLException("Запис трекінгу часу не знайдено.");

            var task = await taskRepository.GetTaskByIdAsync(worklog.TaskId);
            if (task == null)
                throw new GraphQLException("Таску не знайдено.");

            await accessService.EnsureProjectNotArchivedAsync(task.ProjectId);

            var hasProjectAccess = user.IsAdmin || await membershipRepository.IsUserInProjectAsync(task.ProjectId, currentUserId);
            if (!hasProjectAccess)
                throw new GraphQLException("У вас немає доступу до цього проєкту.");

            if (worklog.UserId != currentUserId && !user.IsAdmin)
                throw new GraphQLException("Ви можете видаляти лише власний трекінг часу.");

            return await taskRepository.DeleteWorkLogAsync(workLogId);
        }

        [Authorize]
        public async Task<bool> DeleteTaskAsync(
            Guid taskId,
            ClaimsPrincipal claimsPrincipal,
            [Service] ITaskRepository taskRepository,
            [Service] IUserRepository userRepository,
            [Service] IProjectMembershipRepository membershipRepository,
            [Service] IAccessService accessService)
        {
            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var userId = currentUser.Id;

            var task = await taskRepository.GetTaskByIdAsync(taskId);

            if (task == null)
            {
                throw new GraphQLException("Таску не знайдено.");
            }

            await accessService.EnsureProjectNotArchivedAsync(task.ProjectId);

            var hasProjectAccess = currentUser.IsAdmin ||
                await membershipRepository.IsUserInProjectAsync(
                    task.ProjectId,
                    userId
                );

            if (!hasProjectAccess)
            {
                throw new GraphQLException(
                    "У вас немає прав на видалення цієї таски."
                );
            }

            var hasWorkLogs = await taskRepository.HasWorkLogsAsync(taskId);

            if (hasWorkLogs)
            {
                throw new GraphQLException(
                    "Неможливо видалити таску, оскільки за нею вже залоговано години."
                );
            }

            var isDeleted = await taskRepository.DeleteTaskAsync(taskId);

            if (!isDeleted)
            {
                throw new GraphQLException("Не вдалося видалити таску.");
            }

            return true;
        }
    }
}