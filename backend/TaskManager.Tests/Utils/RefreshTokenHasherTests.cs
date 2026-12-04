using TaskManager.API.Utils;

namespace TaskManager.Tests.Utils;

public class RefreshTokenHasherTests
{
    [Fact]
    public void Hash_ReturnsDeterministicUppercaseHexDigest()
    {
        var hash1 = RefreshTokenHasher.Hash("sample-refresh-token");
        var hash2 = RefreshTokenHasher.Hash("sample-refresh-token");

        Assert.Equal(hash1, hash2);
        Assert.Equal(64, hash1.Length);
        Assert.NotEqual("sample-refresh-token", hash1);
    }

    [Fact]
    public void Matches_ReturnsTrueForMatchingTokenAndFalseForMismatch()
    {
        var storedHash = RefreshTokenHasher.Hash("token-abc-123");

        Assert.True(RefreshTokenHasher.Matches("token-abc-123", storedHash));
        Assert.False(RefreshTokenHasher.Matches("token-abc-124", storedHash));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void Matches_ReturnsFalseWhenStoredHashIsNullOrEmpty(string? storedHash)
    {
        Assert.False(RefreshTokenHasher.Matches("any-token", storedHash));
    }
}
