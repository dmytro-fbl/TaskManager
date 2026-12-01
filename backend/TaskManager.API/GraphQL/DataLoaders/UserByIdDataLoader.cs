using GreenDonut;
using TaskManager.API.Models;
using TaskManager.API.Repositories;

namespace TaskManager.API.GraphQL.DataLoaders
{
    public sealed class UserByIdDataLoader : BatchDataLoader<Guid, User>
    {
        private readonly IUserRepository _userRepository;

        public UserByIdDataLoader(
            IUserRepository userRepository,
            IBatchScheduler batchScheduler,
            DataLoaderOptions options)
            : base(batchScheduler, options)
        {
            _userRepository = userRepository;
        }

        protected override async Task<IReadOnlyDictionary<Guid, User>> LoadBatchAsync(
            IReadOnlyList<Guid> keys,
            CancellationToken cancellationToken)
        {
            return await _userRepository.GetUsersByIdsAsync(keys, cancellationToken);
        }
    }
}
