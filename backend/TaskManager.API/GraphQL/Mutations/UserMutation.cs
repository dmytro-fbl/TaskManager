using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.DTOs;
using TaskManager.API.Repositories;
using TaskManager.API.Services;
using TaskManager.API.Utils;

namespace TaskManager.API.GraphQL.Mutations
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class UserMutation
    {
        [Authorize]
        public async Task<bool> ToggleUserRoleAsync(Guid userId, bool isAdmin, ClaimsPrincipal claimsPrincipal,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            var currentUser = await accessService.EnsureAdminAsync(claimsPrincipal);
            var targetUser = await userRepository.GetUserByIdAsync(userId);

            if (targetUser == null)
            {
                throw new GraphQLException("Користувача не знайдено.");
            }

            if (string.Equals(targetUser.Email, "admin@tasktracker.com", StringComparison.OrdinalIgnoreCase))
            {
                throw new GraphQLException("Ви не можете змінити права головного адміністратора");
            }

            if (currentUser.Id == userId)
            {
                throw new GraphQLException("Ви не можете змінити права доступу до власного акаунту");
            }

            return await userRepository.UpdateUserRoleAsync(userId, isAdmin);
        }

        [Authorize]
        public async Task<bool> ToggleUserStatusAsync(Guid userId, bool isActive, ClaimsPrincipal claimsPrincipal,
           [Service] IUserRepository userRepository,
           [Service] IAccessService accessService)
        {
            var currentUser = await accessService.EnsureAdminAsync(claimsPrincipal);
            var targetUser = await userRepository.GetUserByIdAsync(userId);

            if (targetUser == null)
            {
                throw new GraphQLException("Користувача не знайдено.");
            }

            if (string.Equals(targetUser.Email, "admin@tasktracker.com", StringComparison.OrdinalIgnoreCase))
            {
                throw new GraphQLException("Ви не можете заблокувати головного адміністратора");
            }

            if (currentUser.Id == userId)
            {
                throw new GraphQLException("Ви не можете заблокувати власний акаунт");
            }

            if (isActive && string.IsNullOrEmpty(targetUser.PasswordHash))
            {
                throw new GraphQLException("Не можна активувати користувача, який ще не завершив реєстрацію за запрошенням.");
            }

            return await userRepository.UpdateUserStatusAsync(userId, isActive);
        }
    }
}
