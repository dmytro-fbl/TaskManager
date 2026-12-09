using System.Security.Cryptography;
using System.Text;



namespace TaskManager.API.Utils
{
    public static class PasswordHasher
    {
        private const string Pbkdf2Prefix = "$pbkdf2-sha512$v1$";
        private const int DefaultIterations = 100_000;
        private const int SaltSizeBytes = 16;
        private const int HashSizeBytes = 64;

        public static void CreatePasswordHash(string password, out string passwordHash, out string passwordSalt)
        {
            var saltBytes = RandomNumberGenerator.GetBytes(SaltSizeBytes);
            var hashBytes = Rfc2898DeriveBytes.Pbkdf2(
                Encoding.UTF8.GetBytes(password),
                saltBytes,
                DefaultIterations,
                HashAlgorithmName.SHA512,
                HashSizeBytes);

            passwordSalt = Convert.ToBase64String(saltBytes);
            passwordHash = $"{Pbkdf2Prefix}{DefaultIterations}${Convert.ToBase64String(hashBytes)}";
        }

        public static bool NeedsRehash(string storedHash)
        {
            if (string.IsNullOrEmpty(storedHash) || !storedHash.StartsWith(Pbkdf2Prefix, StringComparison.Ordinal))
            {
                return true;
            }

            var payload = storedHash[Pbkdf2Prefix.Length..];
            var separatorIndex = payload.IndexOf('$');
            if (separatorIndex <= 0)
            {
                return true;
            }

            return !int.TryParse(payload[..separatorIndex], out var iterations) || iterations < DefaultIterations;
        }

        public static bool VerifyPasswordHash(string password, string storedHash, string storedSalt)
        {
            if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(storedHash) || string.IsNullOrEmpty(storedSalt))
            {
                return false;
            }

            byte[] saltBytes;
            try
            {
                saltBytes = Convert.FromBase64String(storedSalt);
            }
            catch (FormatException)
            {
                return false;
            }

            if (storedHash.StartsWith(Pbkdf2Prefix, StringComparison.Ordinal))
            {
                var payload = storedHash[Pbkdf2Prefix.Length..];
                var separatorIndex = payload.IndexOf('$');
                if (separatorIndex <= 0)
                {
                    return false;
                }

                if (!int.TryParse(payload[..separatorIndex], out var iterations) || iterations <= 0)
                {
                    return false;
                }

                byte[] expectedHash;
                try
                {
                    expectedHash = Convert.FromBase64String(payload[(separatorIndex + 1)..]);
                }
                catch (FormatException)
                {
                    return false;
                }

                if (expectedHash.Length == 0)
                {
                    return false;
                }

                var computedHash = Rfc2898DeriveBytes.Pbkdf2(
                    Encoding.UTF8.GetBytes(password),
                    saltBytes,
                    iterations,
                    HashAlgorithmName.SHA512,
                    expectedHash.Length);

                return CryptographicOperations.FixedTimeEquals(computedHash, expectedHash);
            }

            // Legacy HMACSHA512 verification for existing accounts
            byte[] legacyExpectedHash;
            try
            {
                legacyExpectedHash = Convert.FromBase64String(storedHash);
            }
            catch (FormatException)
            {
                return false;
            }

            using var hmac = new HMACSHA512(saltBytes);
            var legacyComputedHash = hmac.ComputeHash(Encoding.UTF8.GetBytes(password));
            return CryptographicOperations.FixedTimeEquals(legacyComputedHash, legacyExpectedHash);
        }
    }
}
