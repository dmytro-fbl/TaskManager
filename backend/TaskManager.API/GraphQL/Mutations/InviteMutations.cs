using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.Repositories;
using TaskManager.API.Services;
using TaskManager.API.Utils;

namespace TaskManager.API.GraphQL.Mutations
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class InviteMutations
    {
        private const int MinPasswordLength = 6;
        private const int MaxPasswordLength = 128;

        [Authorize]
        public async Task<string> GenerateInviteAsync(string email, bool isAdmin,
            ClaimsPrincipal claimsPrincipal,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureAdminAsync(claimsPrincipal, "Тільки адміністратор може створювати запрошення.");

            var normalizedEmail = email?.Trim().ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(normalizedEmail)
                || normalizedEmail.Length < 5
                || normalizedEmail.Length > 255
                || !normalizedEmail.Contains('@'))
            {
                throw new GraphQLException("Вкажіть коректний email.");
            }

            return await userRepository.GenerateInviteAsync(normalizedEmail, isAdmin);
        }

        public async Task<bool> CompleteRegistrationAsync(string token, string name, string password,
            [Service] IUserRepository userRepository)
        {
            var trimmedToken = token?.Trim();
            if (string.IsNullOrWhiteSpace(trimmedToken))
            {
                throw new GraphQLException("Недійсний токен запрошення або його термін дії минув");
            }

            var trimmedName = name?.Trim();
            if (string.IsNullOrWhiteSpace(trimmedName) || trimmedName.Length < 2 || trimmedName.Length > 120)
            {
                throw new GraphQLException("Ім'я має містити від 2 до 120 символів.");
            }

            if (string.IsNullOrEmpty(password) || password.Length < MinPasswordLength || password.Length > MaxPasswordLength)
            {
                throw new GraphQLException($"Пароль має містити від {MinPasswordLength} до {MaxPasswordLength} символів.");
            }

            // Validate invite token before running expensive PBKDF2 hashing to prevent CPU DoS
            var invitedEmail = await userRepository.GetEmailByInviteTokenAsync(trimmedToken);
            if (invitedEmail == null)
            {
                throw new GraphQLException("Недійсний токен запрошення або його термін дії минув");
            }

            PasswordHasher.CreatePasswordHash(password, out string passwordHash, out string passwordSalt);

            var result = await userRepository.CompleteRegistrationAsync(trimmedToken, trimmedName, passwordHash, passwordSalt);

            if (!result)
            {
                throw new GraphQLException("Недійсний токен запрошення або його термін дії минув");
            }

            return true;
        }

        [Authorize]
        public async Task<bool> DeleteInviteAsync(
            Guid userId,
            ClaimsPrincipal claimsPrincipal,
            [Service] IUserRepository userRepository,
            [Service] IAccessService accessService)
        {
            await accessService.EnsureAdminAsync(claimsPrincipal, "Тільки адміністратор може видаляти запрошення.");

            var deleted = await userRepository.DeletePendingInviteAsync(userId);
            if (!deleted)
            {
                throw new GraphQLException("Запрошення не знайдено або користувач вже завершив реєстрацію.");
            }

            return true;
        }
    }
}
