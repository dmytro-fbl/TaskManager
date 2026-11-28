import { useMemo, useState } from 'react';
import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { PlusIcon, SearchIcon, TrashIcon } from '../../../components/icons';
import {
  Badge,
  Button,
  Card,
  Modal,
  compactSelectClass,
  inputClass,
  useToast,
  type BadgeColor,
} from '../../../components/ui';
import { CreateTaskModal } from './CreateTaskModal';

const GET_PROJECT_TASKS_MULTIPLE = gql`
  query GetProjectTasks($projectId: UUID!) {
    projectTasks(projectId: $projectId) {
      id
      projectId
      authorId
      assigneeIds
      statusId
      title
      notes
      priority
      startDate
      dueDate
      createdAt
      updatedAt
    }
  }
`;

const GET_PROJECT_STATUSES_QUERY = gql`
  query GetProjectTaskStatuses($projectId: UUID!) {
    projectStatuses(projectId: $projectId) {
      id
      name
      category
      color
      sortOrder
      isFinal
    }
  }
`;

const GET_PROJECT_MEMBERSHIPS_QUERY = gql`
  query GetProjectTaskMembers($projectId: UUID!) {
    projectMemberships(projectId: $projectId) {
      id
      userId
      user {
        id
        name
        email
        isAdmin
      }
    }
  }
`;

const GET_PROJECT_ROLES_QUERY = gql`
  query GetProjectRoles($projectId: UUID!) {
    projectRoles(projectId: $projectId) {
      id
      name
    }
  }
`;

const UPDATE_TASK_STATUS_MUTATION = gql`
  mutation UpdateTaskStatus($taskId: UUID!, $statusId: UUID!) {
    updateTaskStatus(taskId: $taskId, statusId: $statusId) {
      id
      statusId
      updatedAt
    }
  }
`;

const DELETE_TASK_MUTATION = gql`
  mutation DeleteTask($taskId: UUID!) {
    deleteTask(taskId: $taskId)
  }
`;

interface ProjectTask {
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
  name: string;
  category: string;
  color?: string | null;
  sortOrder: number;
  isFinal: boolean;
}

interface Membership {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    isAdmin: boolean;
  };
}

interface ProjectRole {
  id: string;
  name: string;
}

const PRIORITY_META: Record<string, { label: string; color: BadgeColor }> = {
  critical: { label: 'Критичний', color: 'red' },
  high: { label: 'Високий', color: 'red' },
  medium: { label: 'Середній', color: 'amber' },
  low: { label: 'Низький', color: 'slate' },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function ProjectTasks({
  projectId,
  isArchived = false,
}: {
  projectId: string;
  isArchived?: boolean;
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<ProjectTask | null>(null);

  const tasksQuery = useQuery<{ projectTasks: ProjectTask[] }>(GET_PROJECT_TASKS_MULTIPLE, {
    variables: { projectId },
    fetchPolicy: 'network-only',
  });

  const statusesQuery = useQuery<{ projectStatuses: ProjectStatus[] }>(
    GET_PROJECT_STATUSES_QUERY,
    {
      variables: { projectId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const membershipsQuery = useQuery<{ projectMemberships: Membership[] }>(
    GET_PROJECT_MEMBERSHIPS_QUERY,
    {
      variables: { projectId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const rolesQuery = useQuery<{ projectRoles: ProjectRole[] }>(GET_PROJECT_ROLES_QUERY, {
    variables: { projectId },
    fetchPolicy: 'cache-and-network',
  });

  const [updateTaskStatus] = useMutation(UPDATE_TASK_STATUS_MUTATION);
  const [deleteTask, { loading: deleting }] = useMutation(DELETE_TASK_MUTATION);

  const tasks = tasksQuery.data?.projectTasks ?? [];
  const statuses = useMemo(
    () =>
      [...(statusesQuery.data?.projectStatuses ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    [statusesQuery.data],
  );
  const memberships = membershipsQuery.data?.projectMemberships ?? [];
  const roles = rolesQuery.data?.projectRoles ?? [];

  const membersById = useMemo(() => {
    const map = new Map<string, Membership['user']>();
    for (const m of memberships) {
      map.set(m.userId, m.user);
    }
    return map;
  }, [memberships]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesSearch =
        !q ||
        task.title.toLowerCase().includes(q) ||
        (task.notes?.toLowerCase().includes(q) ?? false);
      const matchesStatus = statusFilter === 'all' || task.statusId === statusFilter;
      const matchesPriority =
        priorityFilter === 'all' || task.priority.toLowerCase() === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter]);

  const handleStatusChange = async (taskId: string, statusId: string) => {
    if (isArchived) return;
    try {
      await updateTaskStatus({ variables: { taskId, statusId } });
      await tasksQuery.refetch();
      showToast('Статус завдання оновлено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося змінити статус.',
        'error',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!taskToDelete || isArchived) return;
    try {
      await deleteTask({ variables: { taskId: taskToDelete.id } });
      setTaskToDelete(null);
      await tasksQuery.refetch();
      showToast('Завдання видалено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити завдання.',
        'error',
      );
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[13rem] max-w-xs">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук завдань..."
            className={`${inputClass} pl-9`}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="all">Усі статуси</option>
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className={`${inputClass} w-auto`}
        >
          <option value="all">Усі пріоритети</option>
          <option value="critical">Критичний</option>
          <option value="high">Високий</option>
          <option value="medium">Середній</option>
          <option value="low">Низький</option>
        </select>

        <Button
          variant="primary"
          disabled={isArchived}
          onClick={() => setIsCreateModalOpen(true)}
          className="ml-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Створити таску</span>
        </Button>
      </div>

      <Card className="divide-y divide-slate-100">
        {tasksQuery.loading && !tasksQuery.data ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Завантаження завдань...
          </div>
        ) : tasksQuery.error ? (
          <div className="p-6 text-center text-sm text-red-600">
            {getFriendlyErrorMessage(tasksQuery.error as CustomApolloError) ||
              'Не вдалося завантажити завдання.'}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {tasks.length === 0
              ? 'У цьому проєкті ще немає завдань.'
              : 'За вашим фільтром завдань не знайдено.'}
          </div>
        ) : (
          filteredTasks.map((task) => {
            const priorityMeta = PRIORITY_META[task.priority.toLowerCase()] ?? {
              label: task.priority,
              color: 'slate' as BadgeColor,
            };
            const visibleAssignees = task.assigneeIds.slice(0, 3);
            const overflowCount = Math.max(task.assigneeIds.length - 3, 0);

            return (
              <div
                key={task.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50/60 transition"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${projectId}/tasks/${task.id}`)}
                  className="font-medium text-slate-900 hover:text-blue-600 text-left flex-1 min-w-[11rem] cursor-pointer transition"
                >
                  {task.title}
                </button>

                <Badge color={priorityMeta.color}>{priorityMeta.label}</Badge>

                <select
                  disabled={isArchived}
                  value={task.statusId}
                  onChange={(e) => handleStatusChange(task.id, e.target.value)}
                  className={compactSelectClass}
                >
                  {statuses.map((status) => (
                    <option key={status.id} value={status.id}>
                      {status.name}
                    </option>
                  ))}
                </select>

                <div className="flex -space-x-1.5 min-w-[4.5rem]">
                  {visibleAssignees.map((userId) => {
                    const user = membersById.get(userId);
                    const displayName = user?.name || 'Учасник';
                    return (
                      <span
                        key={userId}
                        title={displayName}
                        className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-[10px] font-semibold grid place-items-center ring-2 ring-white"
                      >
                        {getInitials(displayName)}
                      </span>
                    );
                  })}
                  {overflowCount > 0 && (
                    <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium grid place-items-center ring-2 ring-white">
                      +{overflowCount}
                    </span>
                  )}
                </div>

                <span className="text-xs text-slate-500 w-24">
                  {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString('uk-UA')
                    : 'Без дедлайну'}
                </span>

                <button
                  type="button"
                  disabled={isArchived}
                  aria-label={`Видалити завдання ${task.title}`}
                  onClick={() => setTaskToDelete(task)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </Card>

      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={async () => {
          await tasksQuery.refetch();
        }}
        projectId={projectId}
        statuses={statuses}
        memberships={memberships}
        roles={roles}
      />

      <Modal
        isOpen={Boolean(taskToDelete)}
        title="Видалення завдання"
        onClose={() => setTaskToDelete(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Ви впевнені, що хочете видалити завдання{' '}
            <strong className="text-slate-900">{taskToDelete?.title}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setTaskToDelete(null)}
              disabled={deleting}
            >
              Скасувати
            </Button>
            <Button
              variant="danger"
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? 'Видалення...' : 'Видалити'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
