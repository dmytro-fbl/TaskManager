import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router-dom';
import { GET_AVAILABLE_PROJECTS_DASHBOARD } from '../../graphql/queries/project/projectQuery';
import { ArrowRightIcon } from '../icons';
import { Badge, Button, Card } from '../ui';

interface AvailableProjectDashboard {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  managerId?: string | null;
  managerName?: string | null;
  managerEmail?: string | null;
}

export function AvailableProjectsSection() {
  const { data, loading, error } = useQuery<{
    availableProjectsDashboard: AvailableProjectDashboard[];
  }>(GET_AVAILABLE_PROJECTS_DASHBOARD, { fetchPolicy: 'cache-and-network' });

  const projects = data?.availableProjectsDashboard ?? [];

  if ((loading && !data) || error || projects.length === 0) {
    return null;
  }

  return (
    <section>
      <h2 className="font-semibold text-slate-900 mb-3">Доступні для перегляду</h2>
      <Card className="divide-y divide-slate-100">
        {projects.map((project) => (
          <div
            key={project.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-medium text-slate-900">{project.title}</span>
              <Badge color="slate">Viewer</Badge>
              {(project.managerName || project.managerEmail) && (
                <span className="text-xs text-slate-400">
                  Менеджер: {project.managerName || project.managerEmail}
                </span>
              )}
            </div>

            <Link to={`/projects/${project.id}`}>
              <Button variant="ghost" size="sm">
                <span>Відкрити</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        ))}
      </Card>
    </section>
  );
}
