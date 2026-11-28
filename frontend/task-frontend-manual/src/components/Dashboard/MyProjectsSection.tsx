import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router-dom';
import { GET_MY_PROJECTS_DASHBOARD } from '../../graphql/queries/project/projectQuery';
import { Badge, BudgetProgress, Card } from '../ui';

interface MyProjectDashboard {
  id: string;
  title: string;
  description?: string | null;
  budgetHours?: number | null;
  status: string;
  myRole: string;
  usedHours: number;
}

function getProjectHealthBadge(usedHours: number, budgetHours?: number | null, status?: string) {
  if (status?.toLowerCase() === 'archived') {
    return <Badge color="slate">Архів</Badge>;
  }
  if (!budgetHours || budgetHours <= 0) {
    return <Badge color="emerald">On Track</Badge>;
  }
  const ratio = (usedHours / budgetHours) * 100;
  if (ratio > 100) {
    return <Badge color="red">Over Budget</Badge>;
  }
  if (ratio >= 80) {
    return <Badge color="amber">At Risk</Badge>;
  }
  return <Badge color="emerald">On Track</Badge>;
}

export function MyProjectsSection() {
  const { data, loading, error } = useQuery<{ myProjectsDashboard: MyProjectDashboard[] }>(
    GET_MY_PROJECTS_DASHBOARD,
    { fetchPolicy: 'cache-and-network' },
  );

  const projects = data?.myProjectsDashboard ?? [];

  return (
    <section>
      <h2 className="font-semibold text-slate-900 mb-3">Мої проєкти</h2>

      {loading && !data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index} className="p-4 h-36 animate-pulse" >
              <div className="h-4 w-32 bg-slate-200 rounded" />
              <div className="h-3 w-48 bg-slate-100 rounded mt-3" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="p-4 text-sm text-red-600">
          Не вдалося завантажити ваші проєкти.
        </Card>
      ) : projects.length === 0 ? (
        <Card className="p-6 text-center text-sm text-slate-500">
          Ви ще не берете участі в жодному проєкті.
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}`} className="block group min-w-0">
              <Card className="p-4 h-full flex flex-col gap-3 hover:border-blue-300 hover:shadow-md transition min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900 leading-snug group-hover:text-blue-600 transition break-words [overflow-wrap:anywhere] min-w-0">
                    {project.title}
                  </h3>
                  {getProjectHealthBadge(project.usedHours, project.budgetHours, project.status)}
                </div>

                {project.description && (
                  <p className="text-sm text-slate-500 line-clamp-2 break-words [overflow-wrap:anywhere]">
                    {project.description}
                  </p>
                )}

                <BudgetProgress
                  usedHours={project.usedHours}
                  budgetHours={project.budgetHours}
                />

                <div className="flex items-center justify-between mt-auto pt-1 text-xs text-slate-500">
                  <span>Роль у проєкті</span>
                  <Badge color="blue">{project.myRole}</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
