import { useQuery } from '@apollo/client/react';
import { GET_DASHBOARD_STATS } from '../../graphql/queries/project/projectQuery';
import { Badge, Card } from '../ui';

interface DashboardStats {
  totalProjects: number;
  totalBudgetHours: number;
  totalUsedHours: number;
  projectsOnTrack: number;
  projectsAtRisk: number;
  projectsOverBudget: number;
}

export function DashboardStatsCard() {
  const { data, loading, error } = useQuery<{ dashboardStats: DashboardStats }>(
    GET_DASHBOARD_STATS,
    { fetchPolicy: 'cache-and-network' },
  );

  if (loading && !data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="p-4 animate-pulse">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-8 w-16 bg-slate-200 rounded mt-2" />
          </Card>
        ))}
      </div>
    );
  }

  if (error || !data?.dashboardStats) {
    return null;
  }

  const stats = data.dashboardStats;
  const usedPercentage =
    stats.totalBudgetHours > 0
      ? Math.round((stats.totalUsedHours / stats.totalBudgetHours) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <Card className="p-4">
        <div className="text-xs text-slate-500">Всього проєктів</div>
        <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mt-1.5">
          {stats.totalProjects}
        </div>
      </Card>

      <Card className="p-4">
        <div className="text-xs text-slate-500">Загальний бюджет</div>
        <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mt-1.5">
          {stats.totalBudgetHours} <span className="text-base font-medium text-slate-500">год</span>
        </div>
      </Card>

      <Card className="p-4">
        <div className="text-xs text-slate-500">Використано</div>
        <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mt-1.5">
          {stats.totalUsedHours} <span className="text-base font-medium text-slate-500">год</span>
        </div>
        <div className="text-xs text-slate-400 mt-1">{usedPercentage}% від бюджету</div>
      </Card>

      <Card className="p-4">
        <div className="text-xs text-slate-500">Здоров&apos;я проєктів</div>
        <div className="flex gap-1.5 mt-2.5 flex-wrap">
          <Badge color="emerald">{stats.projectsOnTrack} On Track</Badge>
          <Badge color="amber">{stats.projectsAtRisk} At Risk</Badge>
          <Badge color="red">{stats.projectsOverBudget} Over</Badge>
        </div>
      </Card>
    </div>
  );
}
