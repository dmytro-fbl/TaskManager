import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@apollo/client/react';
import {
  GET_MY_PROJECTS_DASHBOARD,
  GET_PROJECT_DETAILS,
  GET_PROJECT_MEMBERSHIPS,
} from '../../../graphql/queries/project/projectQuery';
import { GET_ME_QUERY } from '../../../graphql/queries/autorization/autorizationQueries';
import type { GetMeData } from '../../../components/layout/Header';
import { formatHoursMinutes, roundHours } from '../../../utils/timeFormat';
import {
  ArrowLeftIcon,
  CalendarIcon,
  EditIcon,
  InfoIcon,
  LockIcon,
} from '../../../components/icons';
import { Badge, BudgetProgress, Button, Card } from '../../../components/ui';
import { AddUserToProjectForm } from '../../Project/components/InviteExistingUserForm';
import { ProjectMembersTable } from '../../Project/components/ProjectMembersTable';
import { ProjectRolesPanel } from '../../Project/components/ProjectRolesPanel';
import { EditProjectModal } from '../../Project/components/EditProjectModel';
import { ProjectTasks } from './ProjectTasks';

type ProjectTab = 'overview' | 'tasks' | 'team';

interface ProjectDetails {
  id: string;
  title: string;
  description?: string | null;
  budgetCap?: number | null;
  deadline?: string | null;
  status: string;
  ownerId?: string | null;
  isArchived: boolean;
  createdAt: string;
}

interface ProjectMembership {
  id: string;
  userId: string;
  projectRole: string;
}

interface DashboardSummary {
  id: string;
  usedHours: number;
}

function getDeadlineBadge(deadline?: string | null, isArchived?: boolean) {
  if (!deadline || isArchived) return null;
  const deadlineDate = new Date(deadline);
  if (Number.isNaN(deadlineDate.getTime())) return null;

  const diffDays = (deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) {
    return <Badge color="red">Прострочено</Badge>;
  }
  if (diffDays <= 7) {
    return <Badge color="amber">Скоро</Badge>;
  }
  return null;
}

export function ProjectDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<ProjectTab>('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const membersTableRef = useRef<{ refetchMembers: () => void }>(null);

  const { data: meData, loading: meLoading } = useQuery<GetMeData>(GET_ME_QUERY);

  const {
    data: projectData,
    loading: projectLoading,
    error: projectError,
    refetch: refetchProject,
  } = useQuery<{ project: ProjectDetails | null }>(GET_PROJECT_DETAILS, {
    variables: { id },
    skip: !id,
    fetchPolicy: 'cache-and-network',
  });

  const { data: membersData, loading: membersLoading } = useQuery<{
    projectMemberships: ProjectMembership[];
  }>(GET_PROJECT_MEMBERSHIPS, {
    variables: { projectId: id },
    skip: !id,
    fetchPolicy: 'cache-and-network',
  });

  const { data: dashboardData } = useQuery<{
    myProjectsDashboard: DashboardSummary[];
  }>(GET_MY_PROJECTS_DASHBOARD, {
    fetchPolicy: 'cache-and-network',
  });

  const isLoading = (projectLoading && !projectData) || meLoading || (membersLoading && !membersData);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-44 bg-slate-200 rounded animate-pulse" />
        <Card className="p-6 h-48 animate-pulse">
          <div className="h-5 w-60 bg-slate-200 rounded" />
          <div className="h-3 w-full bg-slate-100 rounded mt-4" />
        </Card>
      </div>
    );
  }

  if (projectError && !projectData) {
    return (
      <Card className="p-6 text-center text-sm text-red-600">
        Помилка завантаження проєкту: {projectError.message}
      </Card>
    );
  }

  const project = projectData?.project;
  if (!project) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm text-slate-500">Проєкт не знайдено або у вас немає доступу.</p>
        <Link to="/projects">
          <Button variant="secondary" size="sm">
            Повернутися до проєктів
          </Button>
        </Link>
      </Card>
    );
  }

  const currentUserId = meData?.me?.id;
  const isAdmin = meData?.me?.isAdmin ?? false;
  const currentMembership = membersData?.projectMemberships?.find(
    (member) => member.userId === currentUserId,
  );
  const userProjectRole = currentMembership?.projectRole;

  const isArchived = project.isArchived || project.status?.toLowerCase() === 'archived';
  const hasFullAccess =
    isAdmin ||
    project.ownerId === currentUserId ||
    userProjectRole === 'manager' ||
    userProjectRole === 'contributor';
  const canEditProject =
    isAdmin || project.ownerId === currentUserId || userProjectRole === 'manager';
  const isViewerOnly = !hasFullAccess;

  const usedHours = roundHours(
    dashboardData?.myProjectsDashboard?.find((item) => item.id === project.id)?.usedHours ?? 0,
  );
  const allocatedHours = roundHours(project.budgetCap ?? 0);
  const remainingHours = roundHours(Math.max(allocatedHours - usedHours, 0));

  const tabs: { key: ProjectTab; label: string }[] = [
    { key: 'overview', label: 'Огляд' },
    { key: 'tasks', label: 'Завдання' },
    { key: 'team', label: 'Команда та Ролі' },
  ];

  const handleUserAdded = () => {
    membersTableRef.current?.refetchMembers();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link to="/projects">
          <Button variant="ghost" size="sm">
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Назад до проєктів</span>
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{project.title}</h1>
        <Badge color={isArchived ? 'slate' : 'emerald'}>
          {isArchived ? 'Архів' : 'Активний'}
        </Badge>

        {canEditProject && (
          <div className="ml-auto">
            <Button
              variant="secondary"
              size="sm"
              disabled={isArchived && !isAdmin}
              onClick={() => setIsEditModalOpen(true)}
            >
              <EditIcon className="w-3.5 h-3.5" />
              <span>{isArchived && isAdmin ? 'Керувати архівом' : 'Редагувати проєкт'}</span>
            </Button>
          </div>
        )}
      </div>

      {isArchived && (
        <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-2.5">
          <LockIcon className="w-4 h-4 shrink-0" />
          <span>Проєкт в архіві — лише перегляд, зміни заборонені</span>
        </div>
      )}

      {!isArchived && isViewerOnly && (
        <div className="flex items-center gap-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm px-4 py-2.5">
          <InfoIcon className="w-4 h-4 shrink-0" />
          <span>Ви переглядаєте проєкт у режимі читання</span>
        </div>
      )}

      <div className="border-b border-slate-200 flex gap-6 text-sm overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-2.5 -mb-px border-b-2 font-medium whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <div className="grid md:grid-cols-3 gap-4">
          <Card className="p-5 md:col-span-2 min-w-0 flex flex-col justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-semibold text-slate-900 mb-2">Опис</h2>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere] max-h-72 overflow-y-auto pr-1">
                {project.description?.trim() || 'Опис для цього проєкту не вказано.'}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs text-slate-400">
              Створено {new Date(project.createdAt).toLocaleDateString('uk-UA')}
            </div>
          </Card>

          <div className="space-y-4 min-w-0">
            <Card className="p-5 min-w-0">
              <h2 className="font-semibold text-slate-900 mb-3">Бюджетний ліміт</h2>
              <BudgetProgress usedHours={usedHours} budgetHours={allocatedHours} />
              {allocatedHours > 0 ? (
                <div className="grid grid-cols-3 gap-2 mt-4 text-center text-xs text-slate-500">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-semibold text-slate-900 break-words">
                      {formatHoursMinutes(allocatedHours)}
                    </div>
                    <div className="mt-0.5">Виділено</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-semibold text-slate-900 break-words">
                      {formatHoursMinutes(usedHours)}
                    </div>
                    <div className="mt-0.5">Використано</div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-semibold text-slate-900 break-words">
                      {formatHoursMinutes(remainingHours)}
                    </div>
                    <div className="mt-0.5">Залишок</div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-3">
                  Використано {formatHoursMinutes(usedHours)} (ліміт не встановлено)
                </p>
              )}
            </Card>

            <Card className="p-5">
              <h2 className="font-semibold text-slate-900 mb-2">Дедлайн</h2>
              {project.deadline ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                  <CalendarIcon className="w-4 h-4 text-slate-400" />
                  <span>{new Date(project.deadline).toLocaleDateString('uk-UA')}</span>
                  {getDeadlineBadge(project.deadline, isArchived)}
                </div>
              ) : (
                <p className="text-sm text-slate-400">Не вказано</p>
              )}
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <ProjectTasks
          projectId={project.id}
          isArchived={isArchived || !hasFullAccess}
        />
      )}

      {activeTab === 'team' && (
        <div className="space-y-4">
          {!isArchived && canEditProject && (
            <AddUserToProjectForm projectId={project.id} onUserAdded={handleUserAdded} />
          )}
          <ProjectMembersTable
            ref={membersTableRef}
            projectId={project.id}
            isArchived={isArchived || isViewerOnly}
          />
          <ProjectRolesPanel
            projectId={project.id}
            isArchived={isArchived}
            canManageRoles={canEditProject}
          />
        </div>
      )}

      <EditProjectModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={() => {
          refetchProject();
        }}
        isAdmin={isAdmin}
        project={project}
      />
    </div>
  );
}
