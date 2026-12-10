using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.DTOs;
using TaskManager.API.Extensions;
using TaskManager.API.Repositories;
using TaskManager.API.Services;
using TaskManager.API.Utils;

namespace TaskManager.API.GraphQL.Mutations
{
    [ExtendObjectType(OperationTypeNames.Mutation)]
    public class AuthMutations
    {
        public async Task<AuthPayload> Login(LoginRequest request,
            [Service] IAuthService authService)
        {
            return await authService.LoginAsync(request);
        }

        public async Task<AuthPayload> RefreshTokenAsync(string email, string refreshToken,
            [Service] IUserRepository userRepository, [Service] ITokenService tokenService)
        {
            var user = await userRepository.GetUserByEmail(email);

            if(user == null || !RefreshTokenHasher.Matches(refreshToken, user.RefreshToken))
            {
                throw new GraphQLException("Не вілідний токен оновлення");
            }

            if (!user.IsActive)
            {
                throw new GraphQLException("Ваш акаунт деактивовано.");
            }

            if (user.RefreshTokenExpiryTime == null || user.RefreshTokenExpiryTime < DateTime.UtcNow)
            {
                throw new GraphQLException("Час дії оновлення токена вичерпано. Увійдіть у систему");
            }

            var newAccessToken = tokenService.CreateToken(user);
            var newRefreshToken = tokenService.GenerateRefreshToken();
            var newExpiryTime = DateTime.UtcNow.AddDays(7);

            var rotated = await userRepository.TryRotateRefreshTokenAsync(
                user.Id,
                user.RefreshToken!,
                RefreshTokenHasher.Hash(newRefreshToken),
                newExpiryTime);

            if (!rotated)
            {
                throw new GraphQLException("Токен оновлення вже використано або недійсний. Увійдіть повторно.");
            }

            return new AuthPayload
            {
                AccessToken = newAccessToken,
                RefreshToken = newRefreshToken
            };
        }

        [Authorize]
        public async Task<bool> LogoutAsync(ClaimsPrincipal claimsPrincipal,
            [Service] IUserRepository userRepository)
        {
            if (!claimsPrincipal.TryGetUserId(out var userId))
            {
                throw new GraphQLException("Не вдалося ідентифікувати користувача для виходу");
            }

            await userRepository.UpdateRefreshTokenAsync(userId, null, null);
            return true;
        }
    }
}
