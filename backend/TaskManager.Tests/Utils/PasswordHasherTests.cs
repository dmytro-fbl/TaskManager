using System.Security.Cryptography;
using System.Text;
using TaskManager.API.Utils;

namespace TaskManager.Tests.Utils;

public class PasswordHasherTests
{
    [Fact]
    public void CreatePasswordHash_GeneratesPbkdf2HashAndVerifiesCorrectPassword()
    {
        PasswordHasher.CreatePasswordHash("StrongPass123!", out var hash, out var salt);

        Assert.StartsWith("$pbkdf2-sha512$v1$100000$", hash);
        Assert.False(string.IsNullOrWhiteSpace(salt));
        Assert.False(PasswordHasher.NeedsRehash(hash));
        Assert.True(PasswordHasher.VerifyPasswordHash("StrongPass123!", hash, salt));
        Assert.False(PasswordHasher.VerifyPasswordHash("WrongPass123!", hash, salt));
    }

    [Fact]
    public void CreatePasswordHash_GeneratesUniqueSaltsForSamePassword()
    {
        PasswordHasher.CreatePasswordHash("SamePassword!", out var hash1, out var salt1);
        PasswordHasher.CreatePasswordHash("SamePassword!", out var hash2, out var salt2);

        Assert.NotEqual(salt1, salt2);
        Assert.NotEqual(hash1, hash2);
    }

    [Fact]
    public void VerifyPasswordHash_SupportsLegacyHmacSha512AndFlagsRehash()
    {
        const string password = "LegacyPassword123!";
        using var hmac = new HMACSHA512();
        var legacySalt = Convert.ToBase64String(hmac.Key);
        var legacyHash = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(password)));

        Assert.True(PasswordHasher.NeedsRehash(legacyHash));
        Assert.True(PasswordHasher.VerifyPasswordHash(password, legacyHash, legacySalt));
        Assert.False(PasswordHasher.VerifyPasswordHash("OtherPassword!", legacyHash, legacySalt));
    }

    [Theory]
    [InlineData("", "c2FsdA==")]
    [InlineData("aGFzaA==", "")]
    [InlineData("not-base64!!!", "c2FsdA==")]
    [InlineData("$pbkdf2-sha512$v1$invalid$aGFzaA==", "c2FsdA==")]
    [InlineData("$pbkdf2-sha512$v1$0$aGFzaA==", "c2FsdA==")]
    [InlineData("$pbkdf2-sha512$v1$100000$not-base64!!!", "c2FsdA==")]
    [InlineData("$pbkdf2-sha512$v1$100000$", "c2FsdA==")]
    public void VerifyPasswordHash_ReturnsFalseForMalformedInputs(string storedHash, string storedSalt)
    {
        Assert.False(PasswordHasher.VerifyPasswordHash("AnyPassword", storedHash, storedSalt));
    }

    [Fact]
    public void NeedsRehash_ReturnsTrue_WhenIterationCountBelowDefault()
    {
        Assert.True(PasswordHasher.NeedsRehash("$pbkdf2-sha512$v1$10000$aGFzaA=="));
        Assert.True(PasswordHasher.NeedsRehash(""));
        Assert.False(PasswordHasher.NeedsRehash("$pbkdf2-sha512$v1$100000$aGFzaA=="));
    }
}
