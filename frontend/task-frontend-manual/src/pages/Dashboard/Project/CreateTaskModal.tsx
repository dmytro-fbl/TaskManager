import { useEffect, useState, type FormEvent } from 'react';
import { gql } from '@apollo/client';
import { useMutation } from '@apollo/client/react';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { AlertTriangleIcon, PlusIcon, TrashIcon } from '../../../components/icons';
import { Button, Field, Modal, inputClass, useToast } from '../../../components/ui';

const CREATE_TASK_MUTATION = gql`
  mutation CreateTask($input: CreateTaskInput!) {
    createTask(input: $input) {
      id
      projectId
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

const ASSIGN_USER_TO_TASK_MUTATION = gql`
  mutation AssignUserToTask(
    $taskId: UUID!
    $userId: UUID!
    $roleId: UUID
    $estimatedHours: Decimal!
  ) {
    assignUserToTask(
      taskId: $taskId
      userId: $userId
      roleId: $roleId
      estimatedHours: $estimatedHours
    )
  }
`;

export interface TaskStatusOption {
  id: string;
  name: string;
}

export interface TaskMemberOption {
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface TaskRoleOption {
  id: string;
  name: string;
}

interface DraftAssignee {
  userId: string;
  roleId: string;
  estimatedHours: string;
}

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => Promise<void> | void;
  projectId: string;
  statuses: TaskStatusOption[];
  memberships: TaskMemberOption[];
  roles: TaskRoleOption[];
}

export function CreateTaskModal({
  isOpen,
  onClose,
  onCreated,
  projectId,
  statuses,
  memberships,
  roles,
}: CreateTaskModalProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [statusId, setStatusId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignees, setAssignees] = useState<DraftAssignee[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setNotes('');
    setStatusId(statuses[0]?.id ?? '');
    setPriority('medium');
    setStartDate('');
    setDueDate('');
    setAssignees([]);
    setFormError(null);
  }, [isOpen, statuses]);

  const [createTask, { loading: creating }] = useMutation<{
    createTask: { id: string } | null;
  }>(CREATE_TASK_MUTATION);
  const [assignUser, { loading: assigning }] = useMutation(ASSIGN_USER_TO_TASK_MUTATION);

  const isBusy = creating || assigning;

  const handleAddAssigneeRow = () => {
    setAssignees((prev) => [...prev, { userId: '', roleId: '', estimatedHours: '1' }]);
  };

  const handleUpdateAssignee = (
    index: number,
    patch: Partial<DraftAssignee>,
  ) => {
    setAssignees((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  };

  const handleRemoveAssignee = (index: number) => {
    setAssignees((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError('Назва таски повинна містити щонайменше 2 символи.');
      return;
    }

    const effectiveStatusId = statusId || statuses[0]?.id;
    if (!effectiveStatusId) {
      setFormError('У проєкті відсутні доступні статуси завдань.');
      return;
    }

    const validAssignees = assignees.filter((a) => a.userId);
    const seenUserIds = new Set<string>();
    for (const row of validAssignees) {
      if (seenUserIds.has(row.userId)) {
        setFormError('Одного учасника можна призначити на таску лише один раз.');
        return;
      }
      seenUserIds.add(row.userId);

      const hours = parseFloat(row.estimatedHours);
      if (Number.isNaN(hours) || hours < 0) {
        setFormError('Оцінка годин не може бути від’ємною.');
        return;
      }
    }

    try {
      const result = await createTask({
        variables: {
          input: {
            projectId,
            statusId: effectiveStatusId,
            title: title.trim(),
            notes: notes.trim() || null,
            priority,
            startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : null,
            dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : null,
          },
        },
      });

      const createdTaskId = result.data?.createTask?.id;
      if (createdTaskId && validAssignees.length > 0) {
        for (const assignee of validAssignees) {
          await assignUser({
            variables: {
              taskId: createdTaskId,
              userId: assignee.userId,
              roleId: assignee.roleId || null,
              estimatedHours: parseFloat(assignee.estimatedHours) || 0,
            },
          });
        }
      }

      showToast('Завдання створено');
      await onCreated();
      onClose();
    } catch (err) {
      setFormError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося створити завдання.',
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title="Нове завдання"
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <Field label="Назва завдання *">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Наприклад: API авторизації (JWT)"
            required
            className={inputClass}
          />
        </Field>

        <Field label="Опис">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Деталі реалізації та критерії готовності..."
            className={inputClass}
          />
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Статус">
            <select
              value={statusId}
              onChange={(e) => setStatusId(e.target.value)}
              className={inputClass}
            >
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Пріоритет">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className={inputClass}
            >
              <option value="low">Низький</option>
              <option value="medium">Середній</option>
              <option value="high">Високий</option>
              <option value="critical">Критичний</option>
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Дата початку">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Дедлайн">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Виконавці (опціонально)</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleAddAssigneeRow}
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Додати</span>
            </Button>
          </div>

          {assignees.length > 0 && (
            <div className="space-y-2">
              {assignees.map((row, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_9rem_5.5rem_auto] gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl p-2"
                >
                  <select
                    value={row.userId}
                    onChange={(e) => handleUpdateAssignee(index, { userId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Оберіть учасника...</option>
                    {memberships.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.user.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={row.roleId}
                    onChange={(e) => handleUpdateAssignee(index, { roleId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Без ролі</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={row.estimatedHours}
                    onChange={(e) =>
                      handleUpdateAssignee(index, { estimatedHours: e.target.value })
                    }
                    placeholder="Год"
                    className={inputClass}
                  />

                  <button
                    type="button"
                    aria-label="Прибрати виконавця"
                    onClick={() => handleRemoveAssignee(index)}
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer justify-self-end sm:justify-self-center"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isBusy}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary" disabled={isBusy}>
            {isBusy ? 'Збереження...' : 'Зберегти'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
