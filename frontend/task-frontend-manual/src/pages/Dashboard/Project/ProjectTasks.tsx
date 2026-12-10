import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { useNavigate } from 'react-router-dom';
import { GET_PROJECT_TASKS } from '../../../graphql/queries/task/taskQueries';
import {
  GET_PROJECT_MEMBERSHIPS,
  GET_PROJECT_ROLES,
  GET_PROJECT_STATUSES,
} from '../../../graphql/queries/project/projectQuery';
import {
  DELETE_TASK_MUTATION,
  UPDATE_TASK_STATUS,
} from '../../../graphql/mutations/taskmut/taskMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import {
  KanbanBoardIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '../../../components/icons';
import {
  Badge,
  Button,
  Card,
  Modal,
  compactSelectClass,
  inputClass,
  useToast,
} from '../../../components/ui';
import { CreateTaskModal } from './CreateTaskModal';
import { ProjectKanbanBoard } from './ProjectKanbanBoard';
import {
  getInitials,
  getPriorityMeta,
  type ProjectRole,
  type ProjectStatus,
  type ProjectTask,
  type TaskBoardMembership,
} from './taskBoardUtils';

type TaskViewMode = 'list' | 'board';
const TASKS_VIEW_STORAGE_KEY = 'tasktracker:tasks-view-mode';

function readInitialViewMode(): TaskViewMode {
  try {
    return localStorage.getItem(TASKS_VIEW_STORAGE_KEY) === 'board' ? 'board' : 'list';
  } catch {
    return 'list';
  }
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

  const [viewMode, setViewMode] = useState<TaskViewMode>(readInitialViewMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<ProjectTask | null>(null);
  const movingTaskIdsRef = useRef<Set<string>>(new Set());

  const handleViewModeChange = (mode: TaskViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(TASKS_VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  };

  const tasksQuery = useQuery<{ projectTasks: ProjectTask[] }>(GET_PROJECT_TASKS, {
    variables: { projectId },
    fetchPolicy: 'cache-and-network',
  });

  const statusesQuery = useQuery<{ projectStatuses: ProjectStatus[] }>(
    GET_PROJECT_STATUSES,
    {
      variables: { projectId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const membershipsQuery = useQuery<{ projectMemberships: TaskBoardMembership[] }>(
    GET_PROJECT_MEMBERSHIPS,
    {
      variables: { projectId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const rolesQuery = useQuery<{ projectRoles: ProjectRole[] }>(GET_PROJECT_ROLES, {
    variables: { projectId },
    fetchPolicy: 'cache-and-network',
  });

  const [updateTaskStatus] = useMutation(UPDATE_TASK_STATUS);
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
    const map = new Map<string, TaskBoardMembership['user']>();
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
      const matchesStatus =
        viewMode === 'board' || statusFilter === 'all' || task.statusId === statusFilter;
      const matchesPriority =
        priorityFilter === 'all' || task.priority.toLowerCase() === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter, viewMode]);

  const handleStatusChange = async (taskId: string, statusId: string) => {
    if (isArchived || movingTaskIdsRef.current.has(taskId)) return;
    movingTaskIdsRef.current.add(taskId);
    try {
      await updateTaskStatus({
        variables: { taskId, statusId },
        optimisticResponse: {
          updateTaskStatus: {
            __typename: 'TaskItem',
            id: taskId,
            statusId,
            updatedAt: new Date().toISOString(),
          },
        },
      });
      showToast('Статус завдання оновлено', 'ok', 1400);
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося змінити статус.',
        'error',
      );
    } finally {
      movingTaskIdsRef.current.delete(taskId);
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

        {viewMode === 'list' && (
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
        )}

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

        <div className="ml-auto flex items-center gap-2">
          <div
            role="group"
            aria-label="Режим відображення завдань"
            className="inline-flex bg-slate-100/80 rounded-xl p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => handleViewModeChange('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white shadow-sm font-medium text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" />
              <span>Список</span>
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('board')}
              aria-pressed={viewMode === 'board'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white shadow-sm font-medium text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <KanbanBoardIcon className="w-3.5 h-3.5" />
              <span>Дошка</span>
            </button>
          </div>

          <Button
            variant="primary"
            disabled={isArchived}
            onClick={() => setIsCreateModalOpen(true)}
          >
            <PlusIcon className="w-4 h-4" />
            <span>Створити таску</span>
          </Button>
        </div>
      </div>

      {tasksQuery.loading && !tasksQuery.data ? (
        <Card className="p-8 text-center text-sm text-slate-400">
          Завантаження завдань...
        </Card>
      ) : tasksQuery.error ? (
        <Card className="p-6 text-center text-sm text-red-600">
          {getFriendlyErrorMessage(tasksQuery.error as CustomApolloError) ||
            'Не вдалося завантажити завдання.'}
        </Card>
      ) : viewMode === 'board' ? (
        <ProjectKanbanBoard
          tasks={filteredTasks}
          statuses={statuses}
          membersById={membersById}
          isArchived={isArchived}
          onOpenTask={(taskId) => navigate(`/projects/${projectId}/tasks/${taskId}`)}
          onMoveStatus={handleStatusChange}
          onRequestDelete={setTaskToDelete}
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              {tasks.length === 0
                ? 'У цьому проєкті ще немає завдань.'
                : 'За вашим фільтром завдань не знайдено.'}
            </div>
          ) : (
            filteredTasks.map((task) => {
              const priorityMeta = getPriorityMeta(task.priority);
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
      )}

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
