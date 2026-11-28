import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  DELETE_WORKLOG,
  GET_TASK_WORKLOGS,
  LOG_WORK,
  UPDATE_WORKLOG,
} from '../../../graphql/queries/task/taskQueries';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { AlertTriangleIcon, CheckIcon, CloseIcon, EditIcon, TrashIcon } from '../../../components/icons';
import { Badge, BudgetProgress, Button, Card, inputClass, useToast } from '../../../components/ui';

export interface WorkLogItem {
  id: string;
  taskId: string;
  userId: string;
  userName: string;
  hoursSpent: number;
  logDate: string;
  comment?: string | null;
}

interface TaskWorklogsCardProps {
  taskId: string;
  allocatedHours: number;
  roleByUserId: Map<string, string>;
  currentUserId?: string;
  isAdmin?: boolean;
  canEditTask: boolean;
}

export function TaskWorklogsCard({
  taskId,
  allocatedHours,
  roleByUserId,
  currentUserId,
  isAdmin = false,
  canEditTask,
}: TaskWorklogsCardProps) {
  const { showToast } = useToast();
  const [hoursSpent, setHoursSpent] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingWorkLogId, setEditingWorkLogId] = useState<string | null>(null);
  const [editHours, setEditHours] = useState('');
  const [editComment, setEditComment] = useState('');

  const { data, loading, refetch } = useQuery<{ taskWorklogs: WorkLogItem[] }>(
    GET_TASK_WORKLOGS,
    {
      variables: { taskId },
      fetchPolicy: 'network-only',
    },
  );

  const [logWork, { loading: logging }] = useMutation(LOG_WORK);
  const [updateWorkLog, { loading: updating }] = useMutation(UPDATE_WORKLOG);
  const [deleteWorkLog, { loading: deleting }] = useMutation(DELETE_WORKLOG);

  const worklogs = data?.taskWorklogs ?? [];
  const spentHours = worklogs.reduce((acc, log) => acc + log.hoursSpent, 0);
  const remainingHours = Math.max(allocatedHours - spentHours, 0);

  const handleLogWork = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const hours = Number(hoursSpent);
    if (Number.isNaN(hours) || hours <= 0) {
      setFormError('Вкажіть коректну кількість годин (більше 0).');
      return;
    }

    try {
      await logWork({
        variables: {
          input: {
            taskId,
            hoursSpent: hours,
            comment: comment.trim() || null,
          },
        },
      });
      setHoursSpent('');
      setComment('');
      await refetch();
      showToast('Витрачений час записано');
    } catch (err) {
      setFormError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося зберегти час.',
      );
    }
  };

  const handleStartEdit = (log: WorkLogItem) => {
    setEditingWorkLogId(log.id);
    setEditHours(String(log.hoursSpent));
    setEditComment(log.comment || '');
  };

  const handleSaveEdit = async (workLogId: string) => {
    const hours = Number(editHours);
    if (Number.isNaN(hours) || hours <= 0) {
      showToast('Вкажіть коректну кількість годин (більше 0).', 'error');
      return;
    }

    try {
      await updateWorkLog({
        variables: {
          input: {
            workLogId,
            hoursSpent: hours,
            comment: editComment.trim() || null,
          },
        },
      });
      setEditingWorkLogId(null);
      await refetch();
      showToast('Запис часу оновлено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Помилка при оновленні запису.',
        'error',
      );
    }
  };

  const handleDelete = async (workLogId: string) => {
    try {
      await deleteWorkLog({ variables: { workLogId } });
      if (editingWorkLogId === workLogId) {
        setEditingWorkLogId(null);
      }
      await refetch();
      showToast('Запис часу видалено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Помилка при видаленні запису.',
        'error',
      );
    }
  };

  return (
    <Card className="p-5">
      <h2 className="font-semibold text-slate-900 mb-3">Трекінг часу</h2>

      <div className="grid grid-cols-3 gap-2 text-center text-xs text-slate-500 mb-3">
        <div className="bg-slate-50 rounded-lg py-2 px-1">
          <div className="text-lg font-semibold text-slate-900">
            {allocatedHours} <span className="text-xs font-normal">год</span>
          </div>
          Виділено
        </div>
        <div className="bg-slate-50 rounded-lg py-2 px-1">
          <div className="text-lg font-semibold text-slate-900">
            {spentHours} <span className="text-xs font-normal">год</span>
          </div>
          Використано
        </div>
        <div className="bg-slate-50 rounded-lg py-2 px-1">
          <div className="text-lg font-semibold text-slate-900">
            {remainingHours} <span className="text-xs font-normal">год</span>
          </div>
          Залишок
        </div>
      </div>

      <BudgetProgress usedHours={spentHours} budgetHours={allocatedHours} hideLabels />

      {canEditTask && (
        <form onSubmit={handleLogWork} className="mt-4 space-y-2">
          {formError && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <input
              type="number"
              step="0.5"
              min="0.1"
              value={hoursSpent}
              onChange={(e) => setHoursSpent(e.target.value)}
              placeholder="Год"
              className={`${inputClass} w-24`}
              required
            />
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Що було зроблено..."
              className={`${inputClass} flex-1 min-w-[10rem]`}
            />
            <Button type="submit" variant="primary" disabled={logging}>
              {logging ? 'Збереження...' : 'Записати час'}
            </Button>
          </div>
        </form>
      )}

      <div className="mt-4 divide-y divide-slate-100">
        {loading && !data ? (
          <p className="py-3 text-sm text-slate-400">Завантаження записів часу...</p>
        ) : worklogs.length === 0 ? (
          <p className="py-3 text-sm text-slate-400">Ще немає записів витраченого часу.</p>
        ) : (
          worklogs.map((log) => {
            const roleName = roleByUserId.get(log.userId);
            const canModifyLog = canEditTask && (isAdmin || log.userId === currentUserId);

            if (editingWorkLogId === log.id) {
              return (
                <div key={log.id} className="py-2.5 flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={editHours}
                    onChange={(e) => setEditHours(e.target.value)}
                    className={`${inputClass} w-24`}
                  />
                  <input
                    type="text"
                    value={editComment}
                    onChange={(e) => setEditComment(e.target.value)}
                    placeholder="Коментар"
                    className={`${inputClass} flex-1 min-w-[9rem]`}
                  />
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleSaveEdit(log.id)}
                    aria-label="Зберегти запис часу"
                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                  >
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingWorkLogId(null)}
                    aria-label="Скасувати редагування"
                    className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </div>
              );
            }

            return (
              <div
                key={log.id}
                className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
              >
                <span className="font-medium text-slate-900">{log.userName}</span>
                {roleName && <Badge color="blue">{roleName}</Badge>}
                <span className="text-xs text-slate-400">
                  {new Date(log.logDate).toLocaleDateString('uk-UA')}
                </span>
                <span className="text-slate-500 flex-1 min-w-[8rem]">
                  {log.comment?.trim() || '—'}
                </span>
                <span className="font-semibold text-emerald-600 whitespace-nowrap">
                  +{log.hoursSpent.toFixed(1)} год
                </span>

                {canModifyLog && (
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(log)}
                      aria-label="Редагувати запис часу"
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleDelete(log.id)}
                      aria-label="Видалити запис часу"
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
