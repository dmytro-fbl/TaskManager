import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import { UPDATE_TASK_DETAILS } from '../../../graphql/mutations/taskmut/taskMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { AlertTriangleIcon } from '../../../components/icons';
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
  const [priority, setPriority] = useState(task.priority || 'medium');
  const [startDate, setStartDate] = useState(toDateInputValue(task.startDate));
  const [dueDate, setDueDate] = useState(toDateInputValue(task.dueDate));
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(task.title);
    setNotes(task.notes || '');
    setPriority(task.priority || 'medium');
    setStartDate(toDateInputValue(task.startDate));
    setDueDate(toDateInputValue(task.dueDate));
    setFormError(null);
  }, [isOpen, task]);

  const [updateTaskDetails, { loading, error }] = useMutation(UPDATE_TASK_DETAILS);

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
          <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayedError}</span>
          </div>
        )}

        <Field label="Назва *">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className={inputClass}
          />
        </Field>

        <Field label="Опис">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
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
