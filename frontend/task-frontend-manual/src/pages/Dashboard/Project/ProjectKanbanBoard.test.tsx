import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectKanbanBoard } from './ProjectKanbanBoard';
import { ProjectTasks } from './ProjectTasks';
import type {
  ProjectStatus,
  ProjectTask,
  TaskBoardMembership,
} from './taskBoardUtils';

const mockNavigate = vi.fn();
const mockShowToast = vi.fn();
const mockUpdateTaskStatus = vi.fn().mockResolvedValue({ data: {} });
const mockDeleteTask = vi.fn().mockResolvedValue({ data: { deleteTask: true } });
const mockUseQuery = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('../../../components/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../components/ui')>();
  return {
    ...actual,
    useToast: () => ({ showToast: mockShowToast }),
  };
});

vi.mock('@apollo/client/react', () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (doc: { definitions?: Array<{ name?: { value?: string } }> }) => {
    const opName = doc?.definitions?.[0]?.name?.value;
    if (opName === 'UpdateTaskStatus') {
      return [mockUpdateTaskStatus, { loading: false }];
    }
    return [mockDeleteTask, { loading: false }];
  },
}));

const STATUSES: ProjectStatus[] = [
  { id: 's-todo', name: 'To do', category: 'todo', color: '#64748b', sortOrder: 0, isFinal: false },
  { id: 's-prog', name: 'In progress', category: 'in_progress', color: '#2563eb', sortOrder: 1, isFinal: false },
  { id: 's-done', name: 'Done', category: 'done', color: '#16a34a', sortOrder: 2, isFinal: true },
];

const TASKS: ProjectTask[] = [
  {
    id: 't-1',
    projectId: 'p-1',
    authorId: 'u-1',
    assigneeIds: ['u-1'],
    statusId: 's-todo',
    title: 'Налаштувати Kanban',
    priority: 'high',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 't-2',
    projectId: 'p-1',
    authorId: 'u-1',
    assigneeIds: [],
    statusId: 's-done',
    title: 'Покрити тестами',
    priority: 'medium',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
];

const MEMBERS_BY_ID = new Map<string, TaskBoardMembership['user']>([
  ['u-1', { id: 'u-1', name: 'Олена Коваль', email: 'olena@test.com', isAdmin: false }],
]);

describe('ProjectKanbanBoard', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUpdateTaskStatus.mockClear();
    mockShowToast.mockClear();
  });

  it('groups tasks into status columns and moves task via quick action button', () => {
    const onMoveStatus = vi.fn();

    render(
      <ProjectKanbanBoard
        tasks={TASKS}
        statuses={STATUSES}
        membersById={MEMBERS_BY_ID}
        onOpenTask={vi.fn()}
        onMoveStatus={onMoveStatus}
        onRequestDelete={vi.fn()}
      />,
    );

    const todoColumn = screen.getByTestId('kanban-column-s-todo');
    const progColumn = screen.getByTestId('kanban-column-s-prog');
    const doneColumn = screen.getByTestId('kanban-column-s-done');

    expect(within(todoColumn).getByText('Налаштувати Kanban')).toBeInTheDocument();
    expect(within(progColumn).getByText('Немає завдань')).toBeInTheDocument();
    expect(within(doneColumn).getByText('Покрити тестами')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Перенести Налаштувати Kanban в In progress'));
    expect(onMoveStatus).toHaveBeenCalledWith('t-1', 's-prog');
  });

  it('supports drag-and-drop between columns and ignores drop on same column', () => {
    const onMoveStatus = vi.fn();

    render(
      <ProjectKanbanBoard
        tasks={TASKS}
        statuses={STATUSES}
        membersById={MEMBERS_BY_ID}
        onOpenTask={vi.fn()}
        onMoveStatus={onMoveStatus}
        onRequestDelete={vi.fn()}
      />,
    );

    const card = screen.getByTestId('kanban-card-t-1');
    const todoColumn = screen.getByTestId('kanban-column-s-todo');
    const progColumn = screen.getByTestId('kanban-column-s-prog');

    const dataTransfer = {
      setData: vi.fn(),
      getData: vi.fn().mockReturnValue('t-1'),
      effectAllowed: 'move',
    };

    fireEvent.dragStart(card, { dataTransfer });
    fireEvent.dragOver(todoColumn, { dataTransfer });
    fireEvent.drop(todoColumn, { dataTransfer });
    expect(onMoveStatus).not.toHaveBeenCalled();

    fireEvent.dragOver(progColumn, { dataTransfer });
    fireEvent.drop(progColumn, { dataTransfer });
    expect(onMoveStatus).toHaveBeenCalledWith('t-1', 's-prog');
  });

  it('ignores drops carrying arbitrary text that is not a task id on the board', () => {
    const onMoveStatus = vi.fn();

    render(
      <ProjectKanbanBoard
        tasks={TASKS}
        statuses={STATUSES}
        membersById={MEMBERS_BY_ID}
        onOpenTask={vi.fn()}
        onMoveStatus={onMoveStatus}
        onRequestDelete={vi.fn()}
      />,
    );

    const progColumn = screen.getByTestId('kanban-column-s-prog');
    const arbitraryDataTransfer = {
      getData: vi.fn().mockReturnValue('some-highlighted-page-text'),
    };

    fireEvent.dragOver(progColumn, { dataTransfer: arbitraryDataTransfer });
    fireEvent.drop(progColumn, { dataTransfer: arbitraryDataTransfer });

    expect(onMoveStatus).not.toHaveBeenCalled();
  });

  it('disables dragging and quick move buttons when project is archived', () => {
    const onMoveStatus = vi.fn();

    render(
      <ProjectKanbanBoard
        tasks={TASKS}
        statuses={STATUSES}
        membersById={MEMBERS_BY_ID}
        isArchived
        onOpenTask={vi.fn()}
        onMoveStatus={onMoveStatus}
        onRequestDelete={vi.fn()}
      />,
    );

    const card = screen.getByTestId('kanban-card-t-1');
    expect(card).toHaveAttribute('draggable', 'false');
    expect(
      screen.queryByLabelText('Перенести Налаштувати Kanban в In progress'),
    ).not.toBeInTheDocument();

    fireEvent.drop(screen.getByTestId('kanban-column-s-prog'), {
      dataTransfer: { getData: () => 't-1' },
    });
    expect(onMoveStatus).not.toHaveBeenCalled();
  });
});

describe('ProjectTasks view mode toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUpdateTaskStatus.mockClear();
    mockUseQuery.mockImplementation((doc: { definitions?: Array<{ name?: { value?: string } }> }) => {
      const opName = doc?.definitions?.[0]?.name?.value;
      if (opName === 'GetProjectTasks') {
        return { data: { projectTasks: TASKS }, loading: false, refetch: vi.fn() };
      }
      if (opName === 'GetProjectStatuses') {
        return { data: { projectStatuses: STATUSES }, loading: false };
      }
      if (opName === 'GetProjectMemberships') {
        return {
          data: {
            projectMemberships: [
              { id: 'm-1', userId: 'u-1', user: MEMBERS_BY_ID.get('u-1')! },
            ],
          },
          loading: false,
        };
      }
      return { data: { projectRoles: [] }, loading: false };
    });
  });

  it('toggles between List and Board, persists choice, and triggers optimistic status update', () => {
    render(<ProjectTasks projectId="p-1" />);

    expect(screen.queryByTestId('kanban-board')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Дошка' }));
    expect(screen.getByTestId('kanban-board')).toBeInTheDocument();
    expect(localStorage.getItem('tasktracker:tasks-view-mode')).toBe('board');

    fireEvent.click(screen.getByLabelText('Перенести Налаштувати Kanban в In progress'));
    expect(mockUpdateTaskStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: { taskId: 't-1', statusId: 's-prog' },
        optimisticResponse: expect.objectContaining({
          updateTaskStatus: expect.objectContaining({
            __typename: 'TaskItem',
            id: 't-1',
            statusId: 's-prog',
          }),
        }),
      }),
    );
  });
});
