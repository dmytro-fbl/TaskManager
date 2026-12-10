import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router-dom';
import {
  GET_MY_PROJECTS_DASHBOARD,
  GET_PROJECTS,
} from '../../graphql/queries/project/projectQuery';
import { CalendarIcon, PlusIcon } from '../../components/icons';
import { Badge, BudgetProgress, Button, Card, Modal } from '../../components/ui';
import { getFriendlyErrorMessage } from '../../utils/errorHandler';
import { CreateProjectForm } from './components/CreateProjectForm';

interface ProjectItem {
  id: string;
  title: string;
  description?: string | null;
  budgetCap?: number | null;
  usedHours?: number;
  status: string;
  isArchived: boolean;
  createdAt: string;
}

interface DashboardProjectSummary {
  id: string;
  usedHours: number;
  budgetHours?: number | null;
  myRole?: string;
}

type ProjectFilter = 'all' | 'active' | 'archived';

function getCardBadge(project: ProjectItem, usedHours?: number) {
  if (project.isArchived || project.status?.toLowerCase() === 'archived') {
    return <Badge color="slate">Архів</Badge>;
  }
  if (project.budgetCap && project.budgetCap > 0 && typeof usedHours === 'number') {
    const pct = (usedHours / project.budgetCap) * 100;
    if (pct > 100) return <Badge color="red">Over Budget</Badge>;
    if (pct >= 80) return <Badge color="amber">At Risk</Badge>;
    return <Badge color="emerald">On Track</Badge>;
  }
  return <Badge color="emerald">Активний</Badge>;
}

export function ProjectsPage() {
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const {
    data: projectsData,
    loading,
    error,
    refetch: refetchProjects,
  } = useQuery<{ myProjects: ProjectItem[] }>(GET_PROJECTS, {
    fetchPolicy: 'cache-and-network',
  });

  const { data: dashboardData, refetch: refetchDashboard } = useQuery<{
    myProjectsDashboard: DashboardProjectSummary[];
  }>(GET_MY_PROJECTS_DASHBOARD, {
    fetchPolicy: 'cache-and-network',
  });

  const dashboardByProjectId = useMemo(() => {
    const map = new Map<string, DashboardProjectSummary>();
    for (const item of dashboardData?.myProjectsDashboard ?? []) {
      map.set(item.id, item);
    }
    return map;
  }, [dashboardData]);

  const allProjects = projectsData?.myProjects ?? [];

  const filteredProjects = useMemo(() => {
    if (filter === 'active') {
      return allProjects.filter((p) => !p.isArchived);
    }
    if (filter === 'archived') {
      return allProjects.filter((p) => p.isArchived);
    }
    return allProjects;
  }, [allProjects, filter]);

  const handleCreated = async () => {
    setIsCreateModalOpen(false);
    await Promise.all([refetchProjects(), refetchDashboard()]);
  };

  if (loading && !projectsData) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-900">Проєкти</h1>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-4 h-40 animate-pulse">
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-3 w-full bg-slate-100 rounded mt-3" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error && !projectsData) {
    return (
      <Card className="p-6 text-center text-sm text-rose-600">
        {getFriendlyErrorMessage(error) || 'Не вдалося завантажити проєкти.'}
      </Card>
    );
  }

  const tabs: { key: ProjectFilter; label: string }[] = [
    { key: 'all', label: 'Усі' },
    { key: 'active', label: 'Активні' },
    { key: 'archived', label: 'Архівні' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Проєкти</h1>
        <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
          <PlusIcon className="w-4 h-4" />
          <span>Створити проєкт</span>
        </Button>
      </div>

      <div className="inline-flex bg-slate-100/80 rounded-xl p-1 text-sm">
        {tabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer ${
                active
                  ? 'bg-white shadow-sm font-medium text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filteredProjects.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-500">
          {filter === 'archived'
            ? 'Немає архівних проєктів.'
            : filter === 'active'
            ? 'Немає активних проєктів.'
            : 'Проєктів поки що немає. Створіть перший проєкт.'}
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProjects.map((project) => {
            const summary = dashboardByProjectId.get(project.id);
            const usedHours = project.usedHours ?? summary?.usedHours ?? 0;

            return (
              <Link key={project.id} to={`/projects/${project.id}`} className="block group min-w-0">
                <Card className="p-4 h-full flex flex-col gap-3 hover:border-blue-300 hover:shadow-md transition min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-slate-900 leading-snug group-hover:text-blue-600 transition break-words [overflow-wrap:anywhere] min-w-0">
                      {project.title}
                    </h2>
                    {getCardBadge(project, usedHours)}
                  </div>

                  {project.description ? (
                    <p className="text-sm text-slate-500 line-clamp-2 break-words [overflow-wrap:anywhere]">
                      {project.description}
                    </p>
                  ) : (
                    <p className="text-sm text-slate-400 italic">Без опису</p>
                  )}

                  <BudgetProgress
                    usedHours={usedHours}
                    budgetHours={project.budgetCap}
                  />

                  <div className="flex items-center justify-between mt-auto pt-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                      Створено {new Date(project.createdAt).toLocaleDateString('uk-UA')}
                    </span>
                    {summary?.myRole && <Badge color="blue">{summary.myRole}</Badge>}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isCreateModalOpen}
        title="Новий проєкт"
        onClose={() => setIsCreateModalOpen(false)}
      >
        <CreateProjectForm
          onCreated={handleCreated}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>
    </div>
  );
}

export default ProjectsPage;
