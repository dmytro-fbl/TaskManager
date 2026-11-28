import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router-dom';
import { GET_MANAGER_PROJECTS_DASHBOARD } from '../../graphql/queries/project/projectQuery';
import { formatHoursMinutes } from '../../utils/timeFormat';
import { Badge, BudgetProgress, Card } from '../ui';

interface RoleHoursDto {
  roleName: string;
  usedHours: number;
}

interface ManagerProjectDashboard {
  id: string;
  title: string;
  status: string;
  budgetHours?: number | null;
  usedHours: number;
  rolesHours: RoleHoursDto[];
}

export function ManagerProjectsSection() {
  const { data, loading, error } = useQuery<{
    managerProjectsDashboard: ManagerProjectDashboard[];
  }>(GET_MANAGER_PROJECTS_DASHBOARD, { fetchPolicy: 'cache-and-network' });

  const projects = data?.managerProjectsDashboard ?? [];

  if (loading && !data) {
    return (
      <section>
        <h2 className="font-semibold text-slate-900 mb-3">Проєкти під управлінням</h2>
        <div className="grid md:grid-cols-2 gap-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <Card key={index} className="p-4 h-28 animate-pulse">
              <div className="h-4 w-40 bg-slate-200 rounded" />
            </Card>
          ))}
        </div>
      </section>
    );
  }

  if (error || projects.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="font-semibold text-slate-900 mb-3">Проєкти під управлінням</h2>
      <div className="grid md:grid-cols-2 gap-3">
        {projects.map((project) => (
          <Link key={project.id} to={`/projects/${project.id}`} className="block group">
            <Card className="p-4 h-full space-y-3 hover:border-blue-300 hover:shadow-md transition">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-medium text-slate-900 group-hover:text-blue-600 transition">
                  {project.title}
                </h3>
                {project.status?.toLowerCase() === 'archived' && (
                  <Badge color="slate">Архів</Badge>
                )}
              </div>

              <BudgetProgress
                usedHours={project.usedHours}
                budgetHours={project.budgetHours}
              />

              {project.rolesHours.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {project.rolesHours.map((role) => (
                    <span
                      key={role.roleName}
                      className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-slate-600"
                    >
                      {role.roleName}:{' '}
                      <strong className="font-semibold text-slate-900">
                        {formatHoursMinutes(role.usedHours)}
                      </strong>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Години за ролями ще не зафіксовані</p>
              )}
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
