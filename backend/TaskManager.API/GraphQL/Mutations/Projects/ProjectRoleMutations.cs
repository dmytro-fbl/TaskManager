using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.Models.Constants;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.API.GraphQL.Mutations.Projects
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class ProjectRoleMutations
    {
        [Authorize]
        public async Task<bool> UpdateProjectMemberRoleAsync(
            Guid projectId,
            Guid userId,
            string projectRole,
            Guid? roleLabelId,
            [Service] IProjectMembershipRepository projectRepository,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService,
            ClaimsPrincipal claimsPrincipal)
        {
            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            var currentUserId = currentUser.Id;
            var project = await accessService.EnsureProjectNotArchivedAsync(projectId);

            await accessService.EnsureProjectManagerOrAdminAsync(
                claimsPrincipal,
                projectId,
                project.OwnerId,
                "Тільки менеджер проєкту або системний адміністратор може змінювати ролі учасників.");

            var normalizedRole = projectRole?.Trim().ToLowerInvariant() ?? string.Empty;
            if (!ProjectRoles.Allowed.Contains(normalizedRole))
            {
                throw new GraphQLException("Невірна роль проєкту.");
            }

            if (project.OwnerId == userId && normalizedRole != ProjectRoles.Manager)
            {
                throw new GraphQLException("Не можна змінити системну роль власника проєкту.");
            }

            if (currentUserId == userId)
            {
                var currentRole = await projectRepository.GetUserProjectRoleAsync(projectId, userId);
                if (!string.Equals(currentRole, normalizedRole, StringComparison.Ordinal))
                {
                    throw new GraphQLException("Ви не можете змінювати власну роль у проєкті.");
                }
            }

            if (roleLabelId.HasValue)
            {
                var isValidRole = await taskRepository.IsRoleInProjectAsync(projectId, roleLabelId.Value);
                if (!isValidRole)
                {
                    throw new GraphQLException("Вказана роль не належить цьому проєкту.");
                }
            }

            var success = await projectRepository.UpdateProjectMembershipRoleAsync(
                projectId,
                userId,
                normalizedRole,
                roleLabelId,
                currentUserId
            );

            if (!success)
            {
                throw new GraphQLException("Не вдалося оновити роль користувача в проекті.");
            }

            return true;
        }
    }
}
