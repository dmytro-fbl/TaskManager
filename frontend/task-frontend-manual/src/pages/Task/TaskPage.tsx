import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { GET_PROJECT_DETAILS_FOR_TASK } from '../../graphql/queries/project/projectQuery';
import { GET_TASK_ASSIGNMENTS } from '../../graphql/queries/task/taskQueries';
import { UPDATE_TASK_STATUS } from '../../graphql/mutations/taskmut/taskMutation';
import { useAuth } from '../../context/AuthContext';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../utils/errorHandler';
import { roundHours } from '../../utils/timeFormat';
import {
  ArrowLeftIcon,
  CalendarIcon,
  EditIcon,
  InfoIcon,
  LockIcon,
} from '../../components/icons';
import { Badge, Button, Card, Field, inputClass, useToast, type BadgeColor } from '../../components/ui';
import { EditTaskModal } from './components/EditTaskModal';
import { TaskWorklogsCard } from './components/TaskWorklogsCard';
import { TaskAssignmentsCard, type TaskAssignmentItem } from './components/TaskAssignmentsCard';
import { TaskCommentsSection } from './TaskComment/TaskCommentsSection';

interface TaskItem {
  id: string;
  projectId: string;
  authorId: string;
  assigneeIds: string[];
  statusId: string;
  title: string;
  notes?: string | null;
  priority: string;
  startDate?: string | null;
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ProjectStatus {
  id: string;
  projectId: string;
  name: string;
  category: string;
  color?: string | null;
  sortOrder: number;
  isFinal: boolean;
}

interface ProjectMembership {
  id: string;
  projectId: string;
  userId: string;
  projectRole?: string;
  roleLabelId?: string | null;
  joinedAt?: string;
  user: {
    id: string;
    name: string;
    email: string;
    isAdmin?: boolean;
  };
}

interface ProjectRole {
  id: string;
  projectId: string;
  name: string;
}

interface ProjectTaskContextData {
  project: {
    id: string;
    ownerId?: string | null;
    isArchived: boolean;
    status: string;
  } | null;
  task: TaskItem | null;
  projectStatuses: ProjectStatus[];
  projectMemberships: ProjectMembership[];
  projectRoles: ProjectRole[];
}

const PRIORITY_META: Record<string, { label: string; color: BadgeColor }> = {
  critical: { label: 'Критичний пріоритет', color: 'red' },
  high: { label: 'Високий пріоритет', color: 'red' },
  medium: { label: 'Середній пріоритет', color: 'amber' },
  low: { label: 'Низький пріоритет', color: 'slate' },
};

function getDeadlineBadge(dueDate?: string | null, isArchived?: boolean) {
  if (!dueDate || isArchived) return null;
  const date = new Date(dueDate);
  if (Number.isNaN(date.getTime())) return null;
  const diffDays = (date.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return <Badge color="red">Прострочено</Badge>;
  if (diffDays <= 5) return <Badge color="amber">Скоро</Badge>;
  return null;
}

export function TaskDetailsPage() {
  const { projectId, taskId } = useParams<{ projectId: string; taskId: string }>();
  const { showToast } = useToast();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const { user: currentUser, loading: authLoading } = useAuth();

  const projectQuery = useQuery<ProjectTaskContextData>(GET_PROJECT_DETAILS_FOR_TASK, {
    variables: { projectId, taskId },
    skip: !projectId || !taskId,
    fetchPolicy: 'cache-and-network',
  });

  const assignmentsQuery = useQuery<{ taskAssignments: TaskAssignmentItem[] }>(
    GET_TASK_ASSIGNMENTS,
    {
      variables: { taskId },
      skip: !taskId,
      fetchPolicy: 'cache-and-network',
    },
  );

  const [updateTaskStatus, { loading: updatingStatus }] = useMutation(UPDATE_TASK_STATUS);

  const rawTask = projectQuery.data?.task ?? null;
  const task = rawTask && rawTask.projectId === projectId ? rawTask : null;
  const statuses = useMemo(
    () =>
      [...(projectQuery.data?.projectStatuses ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    [projectQuery.data?.projectStatuses],
  );
  const memberships = projectQuery.data?.projectMemberships ?? [];
  const roles = projectQuery.data?.projectRoles ?? [];
  const assignments = assignmentsQuery.data?.taskAssignments ?? [];

  const allocatedHours = useMemo(
    () => roundHours(assignments.reduce((acc, item) => acc + item.estimatedHours, 0)),
    [assignments],
  );

  const roleByUserId = useMemo(() => {
    const map = new Map<string, string>();
    for (const assignment of assignments) {
      if (assignment.roleName) {
        map.set(assignment.userId, assignment.roleName);
      }
    }
    return map;
  }, [assignments]);

  const currentUserId = currentUser?.id;
  const isAdmin = currentUser?.isAdmin ?? false;
  const isOwner = Boolean(
    currentUserId && projectQuery.data?.project?.ownerId === currentUserId,
  );
  const currentMembership = memberships.find((m) => m.userId === currentUserId);
  const isMember =
    isOwner ||
    currentMembership?.projectRole === 'manager' ||
    currentMembership?.projectRole === 'contributor';
  const isProjectArchived =
    Boolean(projectQuery.data?.project?.isArchived) ||
    projectQuery.data?.project?.status?.toLowerCase() === 'archived';
  const canEditTask = Boolean((isAdmin || isMember) && !isProjectArchived);
  const canManageAssignees = Boolean(
    (isAdmin || isOwner || currentMembership?.projectRole === 'manager') && !isProjectArchived,
  );

  if (authLoading || (projectQuery.loading && !projectQuery.data)) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 bg-slate-200 rounded animate-pulse" />
        <Card className="p-6 h-48 animate-pulse">
          <div className="h-5 w-64 bg-slate-200 rounded" />
        </Card>
      </div>
    );
  }

  if (projectQuery.error && !projectQuery.data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm text-rose-600">
          {getFriendlyErrorMessage(projectQuery.error) || 'Не вдалося завантажити завдання.'}
        </p>
        {projectId && (
          <Link to={`/projects/${projectId}`}>
            <Button variant="secondary" size="sm">
              Назад до проєкту
            </Button>
          </Link>
        )}
      </Card>
    );
  }

  if (!task || !projectId || !taskId) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm text-slate-500">Завдання не знайдено або у вас немає доступу.</p>
        {projectId && (
          <Link to={`/projects/${projectId}`}>
            <Button variant="secondary" size="sm">
              Назад до проєкту
            </Button>
          </Link>
        )}
      </Card>
    );
  }

  const priorityMeta = PRIORITY_META[task.priority.toLowerCase()] ?? {
    label: task.priority,
    color: 'slate' as BadgeColor,
  };

  const handleStatusChange = async (newStatusId: string) => {
    if (!canEditTask) return;
    try {
      await updateTaskStatus({
        variables: { taskId: task.id, statusId: newStatusId },
      });
      await projectQuery.refetch();
      showToast('Статус завдання змінено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося змінити статус.',
        'error',
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link to={`/projects/${projectId}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Назад до проєкту</span>
          </Button>
        </Link>
        <Badge color={priorityMeta.color}>{priorityMeta.label}</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold text-slate-900">{task.title}</h1>
        <Button
          variant="secondary"
          size="sm"
          disabled={!canEditTask}
          onClick={() => setIsEditModalOpen(true)}
          className="ml-auto"
        >
          <EditIcon className="w-3.5 h-3.5" />
          <span>Редагувати таску</span>
        </Button>
      </div>

      {isProjectArchived && (
        <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-2.5">
          <LockIcon className="w-4 h-4 shrink-0" />
          <span>Проєкт в архіві — лише перегляд, зміни заборонені</span>
        </div>
      )}

      {!isProjectArchived && !isAdmin && !isMember && (
        <div className="flex items-center gap-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-sm px-4 py-2.5">
          <InfoIcon className="w-4 h-4 shrink-0" />
          <span>Ви переглядаєте завдання у режимі читання</span>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 min-w-0 space-y-4">
          <Card className="p-5 min-w-0">
            <h2 className="font-semibold text-slate-900 mb-2">Опис</h2>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words [overflow-wrap:anywhere] max-h-72 overflow-y-auto pr-1">
              {task.notes?.trim() || 'Опис для цього завдання не вказано.'}
            </p>
          </Card>

          <TaskWorklogsCard
            taskId={task.id}
            allocatedHours={allocatedHours}
            roleByUserId={roleByUserId}
            canEditTask={canEditTask}
          />

          <TaskCommentsSection
            taskId={task.id}
            memberships={memberships}
            canComment={canEditTask}
          />
        </div>

        <div className="space-y-4">
          <Card className="p-4 space-y-4">
            <Field label="Статус">
              <select
                disabled={!canEditTask || updatingStatus}
                value={task.statusId}
                onChange={(e) => handleStatusChange(e.target.value)}
                className={inputClass}
              >
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </select>
            </Field>

            <div>
              <div className="text-sm font-medium text-slate-600">Дедлайн</div>
              {task.dueDate ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-800 mt-1">
                  <CalendarIcon className="w-4 h-4 text-slate-400" />
                  <span>{new Date(task.dueDate).toLocaleDateString('uk-UA')}</span>
                  {getDeadlineBadge(task.dueDate, isProjectArchived)}
                </div>
              ) : (
                <p className="text-sm text-slate-400 mt-1">Не вказано</p>
              )}
            </div>

            {task.startDate && (
              <div>
                <div className="text-sm font-medium text-slate-600">Дата початку</div>
                <div className="text-sm text-slate-700 mt-1">
                  {new Date(task.startDate).toLocaleDateString('uk-UA')}
                </div>
              </div>
            )}
          </Card>

          <TaskAssignmentsCard
            taskId={task.id}
            assignments={assignments}
            memberships={memberships}
            roles={roles}
            canEditTask={canManageAssignees}
            onUpdated={async () => {
              await assignmentsQuery.refetch();
            }}
          />
        </div>
      </div>

      <EditTaskModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={async () => {
          await projectQuery.refetch();
        }}
        task={task}
      />
    </div>
  );
}

export default TaskDetailsPage;
