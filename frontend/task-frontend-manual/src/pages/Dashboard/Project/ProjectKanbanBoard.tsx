import { useMemo, useState, type DragEvent } from 'react';
import { Badge, Card } from '../../../components/ui';
import { ProjectTaskKanbanCard } from './ProjectTaskKanbanCard';
import type {
  ProjectStatus,
  ProjectTask,
  TaskBoardMembership,
} from './taskBoardUtils';

interface ProjectKanbanBoardProps {
  tasks: ProjectTask[];
  statuses: ProjectStatus[];
  membersById: Map<string, TaskBoardMembership['user']>;
  isArchived?: boolean;
  onOpenTask: (taskId: string) => void;
  onMoveStatus: (taskId: string, statusId: string) => void;
  onRequestDelete: (task: ProjectTask) => void;
}

export function ProjectKanbanBoard({
  tasks,
  statuses,
  membersById,
  isArchived = false,
  onOpenTask,
  onMoveStatus,
  onRequestDelete,
}: ProjectKanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatusId, setDragOverStatusId] = useState<string | null>(null);

  const tasksByStatusId = useMemo(() => {
    const grouped = new Map<string, ProjectTask[]>();
    for (const status of statuses) {
      grouped.set(status.id, []);
    }
    for (const task of tasks) {
      const bucket = grouped.get(task.statusId);
      if (bucket) {
        bucket.push(task);
      }
    }
    return grouped;
  }, [tasks, statuses]);

  const taskStatusById = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of tasks) {
      map.set(task.id, task.statusId);
    }
    return map;
  }, [tasks]);

  if (statuses.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-slate-400">
        У цьому проєкті ще не налаштовані статуси завдань.
      </Card>
    );
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetStatusId: string) => {
    event.preventDefault();
    setDragOverStatusId(null);

    if (isArchived) return;

    const droppedId = event.dataTransfer?.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);

    if (!droppedId || !taskStatusById.has(droppedId)) return;
    if (taskStatusById.get(droppedId) === targetStatusId) return;

    onMoveStatus(droppedId, targetStatusId);
  };

  const containerClass =
    statuses.length <= 3
      ? 'grid grid-cols-1 md:grid-cols-3 gap-3 items-start'
      : 'flex gap-3 overflow-x-auto pb-2 items-start';

  return (
    <div className={containerClass} data-testid="kanban-board">
      {statuses.map((status, index) => {
        const columnTasks = tasksByStatusId.get(status.id) ?? [];
        const isDropTarget = dragOverStatusId === status.id && !isArchived;
        const prevStatus = statuses[index - 1];
        const nextStatus = statuses[index + 1];

        return (
          <div
            key={status.id}
            data-testid={`kanban-column-${status.id}`}
            onDragOver={(event) => {
              if (isArchived) return;
              event.preventDefault();
              if (dragOverStatusId !== status.id) {
                setDragOverStatusId(status.id);
              }
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragOverStatusId((prev) => (prev === status.id ? null : prev));
              }
            }}
            onDrop={(event) => handleDrop(event, status.id)}
            className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
              statuses.length > 3 ? 'min-w-[17rem] w-[17rem] shrink-0' : 'min-w-0'
            } ${
              isDropTarget
                ? 'border-blue-400 bg-blue-50/40'
                : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: status.color || '#64748b' }}
                />
                <h3 className="text-sm font-semibold text-slate-800 truncate">
                  {status.name}
                </h3>
              </div>
              <Badge color="slate">{columnTasks.length}</Badge>
            </div>

            <div className="space-y-2 min-h-[7rem]">
              {columnTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-3 py-6 text-center text-xs text-slate-400">
                  {draggedTaskId && !isArchived
                    ? 'Відпустіть картку тут'
                    : 'Немає завдань'}
                </div>
              ) : (
                columnTasks.map((task) => (
                  <ProjectTaskKanbanCard
                    key={task.id}
                    task={task}
                    membersById={membersById}
                    prevStatus={prevStatus}
                    nextStatus={nextStatus}
                    isArchived={isArchived}
                    onOpenTask={onOpenTask}
                    onMoveStatus={onMoveStatus}
                    onRequestDelete={onRequestDelete}
                    onDragStartTask={(id) => setDraggedTaskId(id)}
                    onDragEndTask={() => {
                      setDraggedTaskId(null);
                      setDragOverStatusId(null);
                    }}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
