import { useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import { CREATE_PROJECT } from '../../../graphql/mutations/project/projectMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { AlertTriangleIcon } from '../../../components/icons';
import { Button, Field, inputClass, useToast } from '../../../components/ui';

interface CreateProjectFormProps {
  onCreated?: () => void | Promise<void>;
  onCancel?: () => void;
}

export function CreateProjectForm({ onCreated, onCancel }: CreateProjectFormProps) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budgetCap, setBudgetCap] = useState('');
  const [deadline, setDeadline] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [createProject, { loading, error }] = useMutation(CREATE_PROJECT);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Назва проєкту повинна містити щонайменше 3 символи.');
      return;
    }

    const parsedBudget = budgetCap.trim() ? parseFloat(budgetCap) : null;
    if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 0)) {
      setFormError('Бюджет не може бути від’ємним.');
      return;
    }

    if (!deadline.trim()) {
      setFormError('Вкажіть дедлайн проєкту.');
      return;
    }

    const parsedDeadline = new Date(deadline).toISOString();

    try {
      await createProject({
        variables: {
          input: {
            title: title.trim(),
            description: description.trim() || null,
            budgetCap: parsedBudget,
            deadline: parsedDeadline,
          },
        },
      });

      setTitle('');
      setDescription('');
      setBudgetCap('');
      setDeadline('');
      showToast('Проєкт успішно створено');
      await onCreated?.();
    } catch {
      // Displayed via Apollo error
    }
  };

  const apiError = getFriendlyErrorMessage(error as CustomApolloError | undefined);
  const displayedError = formError || apiError;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {displayedError && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{displayedError}</span>
        </div>
      )}

      <Field label="Назва проєкту *">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Наприклад: Портал клієнтів"
          className={inputClass}
          required
        />
      </Field>

      <Field label="Опис">
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Короткий опис цілей і завдань проєкту..."
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Бюджет годин">
          <input
            type="number"
            min="0"
            step="0.5"
            value={budgetCap}
            onChange={(e) => setBudgetCap(e.target.value)}
            placeholder="Наприклад: 200"
            className={inputClass}
          />
        </Field>

        <Field label="Дедлайн *">
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className={inputClass}
            required
          />
        </Field>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={loading}>
            Скасувати
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={loading}>
          {loading ? 'Створення...' : 'Створити'}
        </Button>
      </div>
    </form>
  );
}
