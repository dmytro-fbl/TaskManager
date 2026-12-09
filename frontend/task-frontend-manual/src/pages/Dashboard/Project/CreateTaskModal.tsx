import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  ASSIGN_USER_TO_TASK,
  CREATE_TASK,
} from '../../../graphql/mutations/taskmut/taskMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { hoursAndMinutesToDecimal } from '../../../utils/timeFormat';
import { PlusIcon, TrashIcon } from '../../../components/icons';
import { Button, Field, Modal, inputClass, useToast } from '../../../components/ui';

const TASK_TITLE_MAX_LENGTH = 200;
const TASK_NOTES_MAX_LENGTH = 2000;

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
  hours: string;
  minutes: string;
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
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTitle('');
      setNotes('');
      setStatusId(statuses[0]?.id ?? '');
      setPriority('medium');
      setStartDate('');
      setDueDate('');
      setAssignees([]);
      setFormError(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, statuses]);

  useEffect(() => {
    if (isOpen && !statusId && statuses.length > 0) {
      setStatusId(statuses[0].id);
    }
  }, [isOpen, statusId, statuses]);

  const [createTask, { loading: creating }] = useMutation<{
    createTask: { id: string } | null;
  }>(CREATE_TASK);
  const [assignUser, { loading: assigning }] = useMutation(ASSIGN_USER_TO_TASK);

  const isBusy = creating || assigning;

  const handleAddAssigneeRow = () => {
    setAssignees((prev) => [
      ...prev,
      { userId: '', roleId: '', hours: '1', minutes: '0' },
    ]);
  };

  const handleUpdateAssignee = (index: number, patch: Partial<DraftAssignee>) => {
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

    if (notes.trim().length > TASK_NOTES_MAX_LENGTH) {
      setFormError(`Опис не може перевищувати ${TASK_NOTES_MAX_LENGTH} символів.`);
      return;
    }

    if (startDate && dueDate && dueDate < startDate) {
      setFormError('Дедлайн не може бути раніше дати початку.');
      return;
    }

    const effectiveStatusId = statusId || statuses[0]?.id;
    if (!effectiveStatusId) {
      setFormError('У проєкті відсутні доступні статуси завдань.');
      return;
    }

    const validAssignees = assignees.filter((a) => a.userId);
    const seenUserIds = new Set<string>();
    const parsedAssignees: { userId: string; roleId: string | null; decimalHours: number }[] = [];

    for (const row of validAssignees) {
      if (seenUserIds.has(row.userId)) {
        setFormError('Одного учасника можна призначити на таску лише один раз.');
        return;
      }
      seenUserIds.add(row.userId);

      const h = row.hours.trim() ? Math.floor(Number(row.hours)) : 0;
      const m = row.minutes.trim() ? Math.floor(Number(row.minutes)) : 0;
      if (!Number.isFinite(h) || h < 0 || !Number.isFinite(m) || m < 0 || m > 59) {
        setFormError('Вкажіть коректні години та хвилини (0–59) для виконавця.');
        return;
      }

      const decimalHours = hoursAndMinutesToDecimal(h, m);
      if (decimalHours <= 0) {
        setFormError('Оцінка часу для виконавця має бути більшою за 0 хвилин.');
        return;
      }

      parsedAssignees.push({
        userId: row.userId,
        roleId: row.roleId || null,
        decimalHours,
      });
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
      let assignmentError: string | null = null;

      if (createdTaskId && parsedAssignees.length > 0) {
        for (const assignee of parsedAssignees) {
          try {
            await assignUser({
              variables: {
                taskId: createdTaskId,
                userId: assignee.userId,
                roleId: assignee.roleId,
                estimatedHours: assignee.decimalHours,
              },
            });
          } catch (assignErr) {
            assignmentError =
              getFriendlyErrorMessage(assignErr as CustomApolloError) ||
              'Не вдалося призначити одного з виконавців.';
          }
        }
      }

      await onCreated();
      onClose();

      if (assignmentError) {
        showToast(
          `Завдання створено, але не всіх виконавців призначено: ${assignmentError}`,
          'error',
        );
      } else {
        showToast('Завдання створено');
      }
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
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <Field label="Назва завдання *">
          <input
            type="text"
            maxLength={TASK_TITLE_MAX_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Наприклад: API авторизації (JWT)"
            required
            className={inputClass}
          />
        </Field>

        <div>
          <Field label="Опис">
            <textarea
              rows={3}
              maxLength={TASK_NOTES_MAX_LENGTH}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Деталі реалізації та критерії готовності..."
              className={inputClass}
            />
          </Field>
          <div className="mt-1 text-right text-xs text-slate-400">
            {notes.length} / {TASK_NOTES_MAX_LENGTH}
          </div>
        </div>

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
                  className="grid grid-cols-1 sm:grid-cols-[1fr_7.5rem_4.25rem_4.25rem_auto] gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl p-2"
                >
                  <select
                    value={row.userId}
                    onChange={(e) => handleUpdateAssignee(index, { userId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Учасник...</option>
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
                    step="1"
                    value={row.hours}
                    onChange={(e) => handleUpdateAssignee(index, { hours: e.target.value })}
                    placeholder="Год"
                    aria-label="Години"
                    className={inputClass}
                  />

                  <input
                    type="number"
                    min="0"
                    max="59"
                    step="1"
                    value={row.minutes}
                    onChange={(e) => handleUpdateAssignee(index, { minutes: e.target.value })}
                    placeholder="Хв"
                    aria-label="Хвилини"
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
