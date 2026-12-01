import { useEffect, useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  TOGGLE_PROJECT_ARCHIVE,
  UPDATE_PROJECT,
} from '../../../graphql/mutations/project/projectMutation';
import { useAuth } from '../../../context/AuthContext';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { Button, Field, Modal, inputClass, useToast } from '../../../components/ui';

const PROJECT_TITLE_MAX_LENGTH = 180;
const PROJECT_DESCRIPTION_MAX_LENGTH = 1000;

interface EditProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  project: {
    id: string;
    title: string;
    description?: string | null;
    budgetCap?: number | null;
    deadline?: string | null;
    isArchived?: boolean;
    status?: string;
  };
}

function toDateInputValue(isoString?: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
}

export function EditProjectModal({
  isOpen,
  onClose,
  onSuccess,
  project,
}: EditProjectModalProps) {
  const { user } = useAuth();
  const isAdmin = user?.isAdmin ?? false;
  const { showToast } = useToast();
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description || '');
  const [budgetCap, setBudgetCap] = useState(
    project.budgetCap !== null && project.budgetCap !== undefined
      ? String(project.budgetCap)
      : '',
  );
  const [deadline, setDeadline] = useState(toDateInputValue(project.deadline));
  const [formError, setFormError] = useState<string | null>(null);

  const isArchived = Boolean(project.isArchived) || project.status?.toLowerCase() === 'archived';

  useEffect(() => {
    if (!isOpen) return;
    setTitle(project.title);
    setDescription(project.description || '');
    setBudgetCap(
      project.budgetCap !== null && project.budgetCap !== undefined
        ? String(project.budgetCap)
        : '',
    );
    setDeadline(toDateInputValue(project.deadline));
    setFormError(null);
  }, [isOpen, project]);

  const [updateProject, { loading: saving, error }] = useMutation(UPDATE_PROJECT);
  const [toggleArchive, { loading: togglingArchive }] = useMutation(TOGGLE_PROJECT_ARCHIVE);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isArchived) return;
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Назва проєкту повинна містити щонайменше 3 символи.');
      return;
    }

    if (description.trim().length > PROJECT_DESCRIPTION_MAX_LENGTH) {
      setFormError(
        `Опис проєкту не може перевищувати ${PROJECT_DESCRIPTION_MAX_LENGTH} символів.`,
      );
      return;
    }

    const parsedBudget = budgetCap.trim() ? parseFloat(budgetCap) : null;
    if (parsedBudget !== null && (Number.isNaN(parsedBudget) || parsedBudget < 0)) {
      setFormError('Бюджет не може бути від’ємним.');
      return;
    }

    const parsedDeadline = deadline.trim()
      ? new Date(`${deadline}T00:00:00.000Z`).toISOString()
      : null;

    try {
      await updateProject({
        variables: {
          projectId: project.id,
          title: title.trim(),
          description: description.trim() || null,
          budgetCap: parsedBudget,
          deadline: parsedDeadline,
        },
      });
      showToast('Зміни проєкту збережено');
      onSuccess();
      onClose();
    } catch {
      // Displayed via Apollo error state
    }
  };

  const handleToggleArchive = async () => {
    try {
      await toggleArchive({
        variables: {
          projectId: project.id,
          isArchived: !isArchived,
        },
      });
      showToast(isArchived ? 'Проєкт розархівовано' : 'Проєкт заархівовано');
      onSuccess();
      onClose();
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося змінити статус архіву.',
        'error',
      );
    }
  };

  const apiError = getFriendlyErrorMessage(error as CustomApolloError | undefined);
  const displayedError = formError || apiError;

  return (
    <Modal isOpen={isOpen} title="Редагувати проєкт" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {displayedError && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
            {displayedError}
          </div>
        )}

        <Field label="Назва проєкту *">
          <input
            type="text"
            maxLength={PROJECT_TITLE_MAX_LENGTH}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isArchived}
            required
            className={inputClass}
          />
        </Field>

        <div>
          <Field label="Опис">
            <textarea
              rows={3}
              maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isArchived}
              className={inputClass}
            />
          </Field>
          <div className="mt-1 text-right text-xs text-slate-400">
            {description.length} / {PROJECT_DESCRIPTION_MAX_LENGTH}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Бюджет (год)">
            <input
              type="number"
              min="0"
              step="any"
              value={budgetCap}
              onChange={(e) => setBudgetCap(e.target.value)}
              disabled={isArchived}
              className={inputClass}
            />
          </Field>

          <Field label="Дедлайн">
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isArchived}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div>
            {isAdmin && (
              <Button
                type="button"
                variant={isArchived ? 'secondary' : 'danger'}
                disabled={togglingArchive}
                onClick={handleToggleArchive}
              >
                {togglingArchive
                  ? 'Оновлення...'
                  : isArchived
                  ? 'Розархівувати'
                  : 'Архівувати'}
              </Button>
            )}
          </div>

          <div className="flex gap-2 ml-auto">
            <Button type="button" variant="secondary" onClick={onClose}>
              Скасувати
            </Button>
            {!isArchived && (
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Збереження...' : 'Зберегти'}
              </Button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
