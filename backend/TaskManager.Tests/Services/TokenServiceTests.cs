using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using TaskManager.API.Models;
using TaskManager.API.Services;

namespace TaskManager.Tests.Services;

public class TokenServiceTests
{
    private static IConfiguration BuildConfig(string? key = "super-secret-test-signing-key-32-bytes!", int expireMinutes = 15)
    {
        var dict = new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "TaskManager.Test",
            ["Jwt:Audience"] = "TaskManager.Client",
            ["Jwt:ExpireMinutes"] = expireMinutes.ToString()
        };

        if (key is not null)
        {
            dict["Jwt:Key"] = key;
        }

        return new ConfigurationBuilder()
            .AddInMemoryCollection(dict)
            .Build();
    }

    [Fact]
    public void Constructor_ThrowsWhenJwtKeyMissing()
    {
        var config = BuildConfig(key: null);

        Assert.Throws<InvalidOperationException>(() => new TokenService(config));
    }

    [Fact]
    public void CreateToken_ProducesValidJwtWithExpectedClaimsAndIssuer()
    {
        const string key = "super-secret-test-signing-key-32-bytes!";
        var service = new TokenService(BuildConfig(key, expireMinutes: 30));
        var user = new User
        {
            Id = Guid.NewGuid(),
            Name = "Test User",
            Email = "user@test.com"
        };

        var tokenString = service.CreateToken(user);

        var handler = new JwtSecurityTokenHandler();
        var principal = handler.ValidateToken(
            tokenString,
            new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                ValidateIssuer = true,
                ValidIssuer = "TaskManager.Test",
                ValidateAudience = true,
                ValidAudience = "TaskManager.Client",
                ClockSkew = TimeSpan.Zero
            },
            out var validatedToken);

        Assert.NotNull(validatedToken);
        var nameIdClaims = principal.FindAll(ClaimTypes.NameIdentifier).ToList();
        Assert.Single(nameIdClaims);
        Assert.Equal(user.Id.ToString(), nameIdClaims[0].Value);
        Assert.Equal(user.Email, principal.FindFirst(ClaimTypes.Email)?.Value ?? principal.FindFirst(JwtRegisteredClaimNames.Email)?.Value);
    }

    [Fact]
    public void GenerateRefreshToken_ReturnsUniqueBase64TokensOf64Bytes()
    {
        var service = new TokenService(BuildConfig());

        var token1 = service.GenerateRefreshToken();
        var token2 = service.GenerateRefreshToken();

        Assert.NotEqual(token1, token2);
        Assert.Equal(64, Convert.FromBase64String(token1).Length);
        Assert.Equal(64, Convert.FromBase64String(token2).Length);
    }
}
