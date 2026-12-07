import type { DragEvent } from 'react';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  TrashIcon,
} from '../../../components/icons';
import { Badge } from '../../../components/ui';
import {
  getInitials,
  getPriorityMeta,
  type ProjectStatus,
  type ProjectTask,
  type TaskBoardMembership,
} from './taskBoardUtils';

interface ProjectTaskKanbanCardProps {
  task: ProjectTask;
  membersById: Map<string, TaskBoardMembership['user']>;
  prevStatus?: ProjectStatus;
  nextStatus?: ProjectStatus;
  isArchived?: boolean;
  onOpenTask: (taskId: string) => void;
  onMoveStatus: (taskId: string, statusId: string) => void;
  onRequestDelete: (task: ProjectTask) => void;
  onDragStartTask: (taskId: string) => void;
  onDragEndTask: () => void;
}

export function ProjectTaskKanbanCard({
  task,
  membersById,
  prevStatus,
  nextStatus,
  isArchived = false,
  onOpenTask,
  onMoveStatus,
  onRequestDelete,
  onDragStartTask,
  onDragEndTask,
}: ProjectTaskKanbanCardProps) {
  const priorityMeta = getPriorityMeta(task.priority);
  const visibleAssignees = task.assigneeIds.slice(0, 3);
  const overflowCount = Math.max(task.assigneeIds.length - 3, 0);

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    if (isArchived) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData('text/plain', task.id);
    event.dataTransfer.effectAllowed = 'move';
    onDragStartTask(task.id);
  };

  return (
    <div
      draggable={!isArchived}
      onDragStart={handleDragStart}
      onDragEnd={onDragEndTask}
      data-testid={`kanban-card-${task.id}`}
      className={`bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 transition ${
        isArchived
          ? ''
          : 'cursor-grab active:cursor-grabbing hover:border-blue-300 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenTask(task.id)}
          className="text-sm font-medium text-slate-900 hover:text-blue-600 text-left leading-snug break-words [overflow-wrap:anywhere] cursor-pointer transition"
        >
          {task.title}
        </button>

        <button
          type="button"
          disabled={isArchived}
          aria-label={`Видалити завдання ${task.title}`}
          onClick={() => onRequestDelete(task)}
          className="p-1 rounded-lg text-slate-300 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer shrink-0"
        >
          <TrashIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge color={priorityMeta.color}>{priorityMeta.label}</Badge>

        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
          <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
          {task.dueDate
            ? new Date(task.dueDate).toLocaleDateString('uk-UA')
            : 'Без дедлайну'}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <div className="flex -space-x-1.5 min-h-[1.5rem] items-center">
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

        {!isArchived && (prevStatus || nextStatus) && (
          <div className="flex items-center gap-1">
            {prevStatus && (
              <button
                type="button"
                title={`Перенести в ${prevStatus.name}`}
                aria-label={`Перенести ${task.title} в ${prevStatus.name}`}
                onClick={() => onMoveStatus(task.id, prevStatus.id)}
                className="p-1 rounded-md border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition cursor-pointer"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
              </button>
            )}
            {nextStatus && (
              <button
                type="button"
                title={`Перенести в ${nextStatus.name}`}
                aria-label={`Перенести ${task.title} в ${nextStatus.name}`}
                onClick={() => onMoveStatus(task.id, nextStatus.id)}
                className="p-1 rounded-md border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50 transition cursor-pointer"
              >
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
