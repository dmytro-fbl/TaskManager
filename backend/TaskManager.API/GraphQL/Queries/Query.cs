using System.Security.Claims;
using HotChocolate.Authorization;
using TaskManager.API.DTOs.Dashboard;
using TaskManager.API.Repositories.ProjectsRepository;
using TaskManager.API.Services;

namespace TaskManager.API.GraphQL.Queries
{
    public partial class Query
    {
        [Authorize]
        public async Task<DashboardStatsDto> GetDashboardStatsAsync(
            ClaimsPrincipal claimsPrincipal,
            [Service] IDashboardRepository dashboardRepository,
            [Service] IAccessService accessService)
        {
            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await dashboardRepository.GetDashboardStatsAsync(user.Id);
        }

        [Authorize]
        public async Task<IEnumerable<MyProjectDashboardDto>> GetMyProjectsDashboardAsync(
            ClaimsPrincipal claimsPrincipal,
            [Service] IDashboardRepository dashboardRepository,
            [Service] IAccessService accessService)
        {
            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await dashboardRepository.GetMyProjectsWithHoursAsync(user.Id);
        }

        [Authorize]
        public async Task<IEnumerable<ManagerProjectDashboardDto>> GetManagerProjectsDashboardAsync(
            ClaimsPrincipal claimsPrincipal,
            [Service] IDashboardRepository dashboardRepository,
            [Service] IAccessService accessService)
        {
            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await dashboardRepository.GetManagerProjectsWithRoleHoursAsync(user.Id);
        }

        [Authorize]
        public async Task<IEnumerable<AvailableProjectDto>> GetAvailableProjectsDashboardAsync(
            ClaimsPrincipal claimsPrincipal,
            [Service] IDashboardRepository dashboardRepository,
            [Service] IAccessService accessService)
        {
            var user = await accessService.EnsureCurrentUserAsync(claimsPrincipal);
            return await dashboardRepository.GetAvailableProjectsAsync(user.Id);
        }
    }
}