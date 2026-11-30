using System.Security.Claims;
using HotChocolate;
using HotChocolate.Authorization;
using TaskManager.API.Models.Constants;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Repositories.TasksRepository;
using TaskManager.API.Services;

namespace TaskManager.API.GraphQL.Mutations.Projects
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class ProjectInviteMutations
    {
        [Authorize]
        public async Task<bool> InviteExistingUserToProjectAsync(
            Guid projectId,
            string email,
            string projectRole,
            Guid? roleLabelId,
            [Service] IProjectMembershipRepository projectRepository,
            [Service] ITaskRepository taskRepository,
            [Service] IAccessService accessService,
            ClaimsPrincipal claimsPrincipal)
        {
            await accessService.EnsureProjectNotArchivedAsync(projectId);
            var inviter = await accessService.EnsureProjectManagerOrAdminAsync(
                claimsPrincipal,
                projectId,
                deniedMessage: "Тільки менеджер проєкту або адміністратор може запрошувати користувачів.");

            if (string.IsNullOrWhiteSpace(email))
            {
                throw new GraphQLException("Email не може бути порожнім.");
            }

            email = email.Trim().ToLowerInvariant();

            if (string.IsNullOrWhiteSpace(projectRole))
            {
                projectRole = ProjectRoles.Contributor;
            }

            if (!ProjectRoles.Allowed.Contains(projectRole))
            {
                throw new GraphQLException("Невірна роль у проєкті. Дозволені: manager або contributor.");
            }

            if (roleLabelId.HasValue)
            {
                var isValidRole = await taskRepository.IsRoleInProjectAsync(projectId, roleLabelId.Value);
                if (!isValidRole)
                {
                    throw new GraphQLException("Вказана роль не належить цьому проєкту.");
                }
            }

            var result = await projectRepository.CreateProjectInvitationForExistingUserAsync(
                projectId,
                email,
                projectRole,
                inviter.Id,
                roleLabelId
            );

            if (!result)
            {
                throw new GraphQLException("Не вдалося створити запрошення.");
            }

            return true;
        }

        [Authorize]
        public async Task<bool> AcceptProjectInviteAsync(
            string token,
            [Service] IProjectMembershipRepository projectRepository,
            [Service] IAccessService accessService,
            ClaimsPrincipal claimsPrincipal)
        {
            var currentUser = await accessService.EnsureCurrentUserAsync(claimsPrincipal);

            var success = await projectRepository.AcceptProjectInvitationAsync(token, currentUser.Id);
            if (!success)
            {
                throw new GraphQLException("Запрошення недійсне або термін його дії минув.");
            }

            return true;
        }

        [Authorize]
        public async Task<bool> AddUserToProjectDirectlyAsync(
            Guid projectId,
            string email,
            string projectRole,
            [Service] IProjectMembershipRepository projectRepository,
            [Service] IAccessService accessService,
            ClaimsPrincipal claimsPrincipal)
        {
            await accessService.EnsureProjectNotArchivedAsync(projectId);
            await accessService.EnsureProjectManagerOrAdminAsync(
                claimsPrincipal,
                projectId,
                deniedMessage: "Тільки менеджер проєкту або адміністратор може додавати користувачів.");

            if (string.IsNullOrWhiteSpace(email))
            {
                throw new GraphQLException("Email не може бути порожнім.");
            }

            email = email.Trim().ToLowerInvariant();

            if (string.IsNullOrWhiteSpace(projectRole))
            {
                projectRole = ProjectRoles.Contributor;
            }

            if (!ProjectRoles.Allowed.Contains(projectRole))
            {
                throw new GraphQLException("Невірна роль у проєкті. Дозволені: manager або contributor.");
            }

            return await projectRepository.InviteUserToProjectAsync(projectId, email, projectRole);
        }
    }
}