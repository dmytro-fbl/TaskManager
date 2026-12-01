using HotChocolate.Types;
using TaskManager.API.GraphQL.DataLoaders;
using TaskManager.API.Models;
using TaskManager.API.Models.ProjectsTables;

namespace TaskManager.API.GraphQL.Extensions
{
    [ExtendObjectType(typeof(ProjectMembership))]
    public class ProjectMembershipExtensions
    {
        public async Task<User> GetUser(
            [Parent] ProjectMembership membership,
            UserByIdDataLoader userByIdDataLoader,
            CancellationToken cancellationToken)
        {
            var user = await userByIdDataLoader.LoadAsync(membership.UserId, cancellationToken);
            if (user == null)
            {
                throw new GraphQLException("Користувача для цього membership не знайдено.");
            }

            return user;
        }
    }
}