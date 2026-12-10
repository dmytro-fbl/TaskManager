import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import { UPDATE_TASK_DETAILS } from '../../../graphql/mutations/taskmut/taskMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { Button, Field, Modal, inputClass, useToast } from '../../../components/ui';

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
  task: {
    id: string;
    title: string;
    notes?: string | null;
    priority: string;
    startDate?: string | null;
    dueDate?: string | null;
  };
}

function toDateInputValue(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
}

export function EditTaskModal({
  isOpen,
  onClose,
  onSuccess,
  task,
}: EditTaskModalProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes || '');
  const [priority, setPriority] = useState(task.priority?.toLowerCase() || 'medium');
  const [startDate, setStartDate] = useState(toDateInputValue(task.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(task.dueDate));
  const [formError, setFormError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [updateTaskDetails, { loading, error, reset: resetUpdate }] =
    useMutation(UPDATE_TASK_DETAILS);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTitle(task.title);
      setNotes(task.notes || '');
      setPriority(task.priority?.toLowerCase() || 'medium');
      setStartDate(toDateInputValue(task.startDate));
      setDueDate(toDateInputValue(task.dueDate));
      setFormError(null);
      resetUpdate();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, task, resetUpdate]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (title.trim().length < 2) {
      setFormError('Назва таски повинна містити щонайменше 2 символи.');
      return;
    }

    if (startDate && dueDate && dueDate < startDate) {
      setFormError('Дедлайн не може бути раніше дати початку.');
      return;
    }

    try {
      await updateTaskDetails({
        variables: {
          input: {
            taskId: task.id,
            title: title.trim(),
            notes: notes.trim() || null,
            priority,
            startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : null,
            dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`).toISOString() : null,
          },
        },
      });
      showToast('Зміни таски збережено');
      await onSuccess();
      onClose();
    } catch {
      // Displayed via Apollo error state
    }
  };

  const apiError = getFriendlyErrorMessage(error as CustomApolloError | undefined);
  const displayedError = formError || apiError;

  return (
    <Modal isOpen={isOpen} title="Редагувати таску" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {displayedError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {displayedError}
          </div>
        )}

        <Field label="Назва *">
          <input
            type="text"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className={inputClass}
          />
        </Field>

        <div>
          <Field label="Опис">
            <textarea
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="mt-1 text-right text-xs text-slate-400">
            {notes.length} / 2000
          </div>
        </div>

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

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>
            Скасувати
          </Button>
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? 'Збереження...' : 'Зберегти'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
