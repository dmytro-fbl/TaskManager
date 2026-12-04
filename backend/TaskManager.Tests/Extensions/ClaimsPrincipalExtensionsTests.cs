using System.Security.Claims;
using HotChocolate;
using TaskManager.API.Extensions;

namespace TaskManager.Tests.Extensions;

public class ClaimsPrincipalExtensionsTests
{
    [Fact]
    public void TryGetUserId_ExtractsGuidFromNameIdentifierClaim()
    {
        var expectedId = Guid.NewGuid();
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, expectedId.ToString())
        ]));

        var ok = principal.TryGetUserId(out var userId);

        Assert.True(ok);
        Assert.Equal(expectedId, userId);
        Assert.Equal(expectedId, principal.GetUserId());
    }

    [Fact]
    public void TryGetUserId_FallsBackToSubClaim()
    {
        var expectedId = Guid.NewGuid();
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
        [
            new Claim("sub", expectedId.ToString())
        ]));

        var ok = principal.TryGetUserId(out var userId);

        Assert.True(ok);
        Assert.Equal(expectedId, userId);
    }

    [Theory]
    [InlineData("not-a-guid")]
    [InlineData("")]
    public void GetUserId_ThrowsGraphQLExceptionWhenClaimInvalidOrMissing(string value)
    {
        var claims = string.IsNullOrEmpty(value)
            ? Array.Empty<Claim>()
            : [new Claim(ClaimTypes.NameIdentifier, value)];
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims));

        Assert.False(principal.TryGetUserId(out _));
        Assert.Throws<GraphQLException>(() => principal.GetUserId());
    }
}
