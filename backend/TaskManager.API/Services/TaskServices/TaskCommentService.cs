using HotChocolate;
using TaskManager.API.DTOs.Tasks.Comments;
using TaskManager.API.Models.TasksTables.Comments;
using TaskManager.API.Repositories;
using TaskManager.API.Repositories.CommentsRepository;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services.TaskServices;

namespace TaskManager.API.Services
{
    public class TaskCommentService : ITaskCommentService
    {
        private readonly ITaskCommentsRepository _commentRepository;
        private readonly ITaskRepository _taskRepository;
        private readonly IProjectMembershipRepository _membershipRepository;
        private readonly IUserRepository _userRepository;
        private readonly IAccessService _accessService;

        public TaskCommentService(
            ITaskCommentsRepository commentRepository,
            ITaskRepository taskRepository,
            IProjectMembershipRepository membershipRepository,
            IUserRepository userRepository,
            IAccessService accessService)
        {
            _commentRepository = commentRepository;
            _taskRepository = taskRepository;
            _membershipRepository = membershipRepository;
            _userRepository = userRepository;
            _accessService = accessService;
        }

        private async Task<(Guid ProjectId, Models.User User)> CheckReadAccessAsync(Guid taskId, Guid userId)
        {
            var task = await _taskRepository.GetTaskByIdAsync(taskId);
            if (task == null) throw new GraphQLException("Таску не знайдено.");

            var user = await _userRepository.GetUserByIdAsync(userId);
            if (user == null) throw new GraphQLException("Користувача не знайдено.");
            if (!user.IsActive) throw new GraphQLException("Ваш акаунт деактивовано.");

            return (task.ProjectId, user);
        }

        private async Task<(Guid ProjectId, Models.User User)> CheckProjectAccessAsync(Guid taskId, Guid userId)
        {
            var (projectId, user) = await CheckReadAccessAsync(taskId, userId);

            var hasAccess = user.IsAdmin || await _membershipRepository.IsUserInProjectAsync(projectId, userId);

            if (!hasAccess)
                throw new GraphQLException("У вас немає доступу до цього проєкту.");

            return (projectId, user);
        }

        public async Task<IEnumerable<TaskComment>> GetCommentsByTaskIdAsync(Guid taskId, Guid userId)
        {
            await CheckReadAccessAsync(taskId, userId);
            return await _commentRepository.GetByTaskIdAsync(taskId);
        }

        public async Task<IEnumerable<TaskCommentVersion>> GetVersionsAsync(Guid commentId, Guid userId)
        {
            var comment = await _commentRepository.GetByIdAsync(commentId);
            if (comment == null) throw new GraphQLException("Коментар не знайдено.");

            await CheckReadAccessAsync(comment.TaskId, userId);
            return await _commentRepository.GetVersionsAsync(commentId);
        }

        private const int MaxCommentBodyLength = 5000;

        public async Task<TaskComment> CreateCommentAsync(CreateTaskCommentInput input, Guid userId)
        {
            var (projectId, _) = await CheckProjectAccessAsync(input.TaskId, userId);
            await _accessService.EnsureProjectNotArchivedAsync(projectId);

            var trimmedBody = input.Body?.Trim();
            if (string.IsNullOrWhiteSpace(trimmedBody))
                throw new GraphQLException("Коментар не може бути порожнім.");

            if (trimmedBody.Length > MaxCommentBodyLength)
                throw new GraphQLException($"Коментар не може перевищувати {MaxCommentBodyLength} символів.");

            if (input.ParentCommentId.HasValue)
            {
                var parent = await _commentRepository.GetByIdAsync(input.ParentCommentId.Value);
                if (parent == null || parent.TaskId != input.TaskId)
                    throw new GraphQLException("Батьківський коментар не знайдено або він належить іншій тасці.");
                if (parent.IsDeleted)
                    throw new GraphQLException("Не можна відповідати на видалений коментар.");
            }

            var newComment = new TaskComment
            {
                TaskId = input.TaskId,
                AuthorId = userId,
                ParentCommentId = input.ParentCommentId,
                Body = trimmedBody,
                CreatedAt = DateTimeOffset.UtcNow,
                IsEdited = false,
                IsDeleted = false
            };

            var commentId = await _commentRepository.CreateAsync(newComment);
            return await _commentRepository.GetByIdAsync(commentId)
                   ?? throw new GraphQLException("Помилка при отриманні створеного коментаря.");
        }

        public async Task<TaskComment> UpdateCommentAsync(UpdateTaskCommentInput input, Guid userId)
        {
            var trimmedBody = input.Body?.Trim();
            if (string.IsNullOrWhiteSpace(trimmedBody))
                throw new GraphQLException("Коментар не може бути порожнім.");

            if (trimmedBody.Length > MaxCommentBodyLength)
                throw new GraphQLException($"Коментар не може перевищувати {MaxCommentBodyLength} символів.");

            var comment = await _commentRepository.GetByIdAsync(input.CommentId);
            if (comment == null) throw new GraphQLException("Коментар не знайдено.");
            if (comment.IsDeleted) throw new GraphQLException("Не можна редагувати видалений коментар.");

            var (projectId, user) = await CheckProjectAccessAsync(comment.TaskId, userId);
            await _accessService.EnsureProjectNotArchivedAsync(projectId);

            if (comment.AuthorId != userId && !user.IsAdmin)
                throw new GraphQLException("У вас немає прав для редагування цього коментаря.");

            if (string.Equals(comment.Body, trimmedBody, StringComparison.Ordinal))
            {
                return comment;
            }

            await _commentRepository.UpdateAsync(input.CommentId, trimmedBody);

            return await _commentRepository.GetByIdAsync(input.CommentId)
                   ?? throw new GraphQLException("Помилка при отриманні оновленого коментаря.");
        }

        public async Task DeleteCommentAsync(DeleteTaskCommentInput input, Guid userId)
        {
            var comment = await _commentRepository.GetByIdAsync(input.CommentId);
            if (comment == null) throw new GraphQLException("Коментар не знайдено.");
            if (comment.IsDeleted) throw new GraphQLException("Коментар вже видалено.");

            var (projectId, user) = await CheckProjectAccessAsync(comment.TaskId, userId);
            await _accessService.EnsureProjectNotArchivedAsync(projectId);

            if (comment.AuthorId != userId && !user.IsAdmin)
                throw new GraphQLException("У вас немає прав для видалення цього коментаря.");

            await _commentRepository.DeleteAsync(input.CommentId);
        }
    }
}