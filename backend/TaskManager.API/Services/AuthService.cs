using TaskManager.API.DTOs;
using TaskManager.API.Repositories;
using TaskManager.API.Utils;


namespace TaskManager.API.Services
{
    public class AuthService : IAuthService
    {
        private readonly IUserRepository _userRepository;
        private readonly ITokenService _tokenService;

        public AuthService(IUserRepository userRepository, ITokenService tokenService)
        {
            _userRepository = userRepository;
            _tokenService = tokenService;
        }

        private const int MaxPasswordLength = 128;

        public async Task<AuthPayload> LoginAsync(LoginRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email)
                || string.IsNullOrEmpty(request.Password)
                || request.Password.Length > MaxPasswordLength)
            {
                throw new GraphQLException("Неправильний email або пароль");
            }

            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var user = await _userRepository.GetUserByEmail(normalizedEmail);

            if (user == null || user.PasswordHash == null || user.PasswordSalt == null)
            {
                throw new GraphQLException("Неправильний email або пароль");
            }

            bool isPasswordValid = PasswordHasher.VerifyPasswordHash(
                request.Password,
                user.PasswordHash,
                user.PasswordSalt);

            if (!isPasswordValid)
            {
                throw new GraphQLException("Неправильний email або пароль");
            }

            if (!user.IsActive)
            {
                throw new GraphQLException("Ваш аккаунт не активовано");
            }

            if (PasswordHasher.NeedsRehash(user.PasswordHash))
            {
                PasswordHasher.CreatePasswordHash(request.Password, out var newHash, out var newSalt);
                await _userRepository.UpdatePasswordHashAsync(user.Id, newHash, newSalt);
            }

            var accessToken = _tokenService.CreateToken(user);
            var refreshToken = _tokenService.GenerateRefreshToken();

            var refreshTokenExpiry = DateTime.UtcNow.AddDays(7);

            await _userRepository.UpdateRefreshTokenAsync(user.Id, RefreshTokenHasher.Hash(refreshToken), refreshTokenExpiry);

            return new AuthPayload
            {
                AccessToken = accessToken,
                RefreshToken = refreshToken
            };
        }
    }
}
