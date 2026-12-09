import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import {
  DELETE_WORKLOG,
  GET_TASK_WORKLOGS,
  LOG_WORK,
  UPDATE_WORKLOG,
} from '../../../graphql/queries/task/taskQueries';
import { useAuth } from '../../../context/AuthContext';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import {
  decimalToHoursAndMinutes,
  formatHoursMinutes,
  hoursAndMinutesToDecimal,
  roundHours,
} from '../../../utils/timeFormat';
import { CheckIcon, CloseIcon, EditIcon, TrashIcon } from '../../../components/icons';
import { Badge, BudgetProgress, Button, Card, inputClass, useToast } from '../../../components/ui';

export interface WorkLogItem {
  id: string;
  taskId: string;
  userId: string;
  userName: string;
  roleName?: string | null;
  hoursSpent: number;
  logDate: string;
  comment?: string | null;
}

interface TaskWorklogsCardProps {
  taskId: string;
  allocatedHours: number;
  roleByUserId: Map<string, string>;
  canEditTask: boolean;
}

function parseNonNegativeInt(raw: string): number {
  if (!raw.trim()) return 0;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : NaN;
}

export function TaskWorklogsCard({
  taskId,
  allocatedHours,
  roleByUserId,
  canEditTask,
}: TaskWorklogsCardProps) {
  const { user } = useAuth();
  const currentUserId = user?.id;
  const isAdmin = user?.isAdmin ?? false;
  const { showToast } = useToast();
  const [hoursInput, setHoursInput] = useState('');
  const [minutesInput, setMinutesInput] = useState('');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingWorkLogId, setEditingWorkLogId] = useState<string | null>(null);
  const [editHoursInput, setEditHoursInput] = useState('');
  const [editMinutesInput, setEditMinutesInput] = useState('');
  const [editComment, setEditComment] = useState('');

  const { data, loading, error, refetch } = useQuery<{ taskWorklogs: WorkLogItem[] }>(
    GET_TASK_WORKLOGS,
    {
      variables: { taskId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const [logWork, { loading: logging }] = useMutation(LOG_WORK);
  const [updateWorkLog, { loading: updating }] = useMutation(UPDATE_WORKLOG);
  const [deleteWorkLog, { loading: deleting }] = useMutation(DELETE_WORKLOG);

  const worklogs = data?.taskWorklogs ?? [];
  const spentHours = roundHours(
    worklogs.reduce((acc, log) => acc + log.hoursSpent, 0),
  );
  const safeAllocated = roundHours(allocatedHours);
  const remainingHours = roundHours(Math.max(safeAllocated - spentHours, 0));

  const handleLogWork = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsedHours = parseNonNegativeInt(hoursInput);
    const parsedMinutes = parseNonNegativeInt(minutesInput);

    if (Number.isNaN(parsedHours) || Number.isNaN(parsedMinutes) || parsedMinutes > 59) {
      setFormError('Вкажіть цілі години та хвилини (0–59).');
      return;
    }

    const totalDecimal = hoursAndMinutesToDecimal(parsedHours, parsedMinutes);
    if (totalDecimal <= 0) {
      setFormError('Вкажіть час роботи (більше 0 хвилин).');
      return;
    }

    try {
      await logWork({
        variables: {
          input: {
            taskId,
            hoursSpent: totalDecimal,
            comment: comment.trim() || null,
          },
        },
      });
      setHoursInput('');
      setMinutesInput('');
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
    const { hours, minutes } = decimalToHoursAndMinutes(log.hoursSpent);
    setEditingWorkLogId(log.id);
    setEditHoursInput(String(hours));
    setEditMinutesInput(String(minutes));
    setEditComment(log.comment || '');
  };

  const handleSaveEdit = async (workLogId: string) => {
    const parsedHours = parseNonNegativeInt(editHoursInput);
    const parsedMinutes = parseNonNegativeInt(editMinutesInput);

    if (Number.isNaN(parsedHours) || Number.isNaN(parsedMinutes) || parsedMinutes > 59) {
      showToast('Вкажіть цілі години та хвилини (0–59).', 'error');
      return;
    }

    const totalDecimal = hoursAndMinutesToDecimal(parsedHours, parsedMinutes);
    if (totalDecimal <= 0) {
      showToast('Вкажіть час роботи (більше 0 хвилин).', 'error');
      return;
    }

    try {
      await updateWorkLog({
        variables: {
          input: {
            workLogId,
            hoursSpent: totalDecimal,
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
          <div className="text-sm sm:text-base font-semibold text-slate-900">
            {formatHoursMinutes(safeAllocated)}
          </div>
          Виділено
        </div>
        <div className="bg-slate-50 rounded-lg py-2 px-1">
          <div className="text-sm sm:text-base font-semibold text-slate-900">
            {formatHoursMinutes(spentHours)}
          </div>
          Використано
        </div>
        <div className="bg-slate-50 rounded-lg py-2 px-1">
          <div className="text-sm sm:text-base font-semibold text-slate-900">
            {formatHoursMinutes(remainingHours)}
          </div>
          Залишок
        </div>
      </div>

      <BudgetProgress usedHours={spentHours} budgetHours={safeAllocated} hideLabels />

      {canEditTask && (
        <form onSubmit={handleLogWork} className="mt-4 space-y-2">
          {formError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                step="1"
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                placeholder="0 год"
                aria-label="Години"
                className={`${inputClass} w-20`}
              />
              <input
                type="number"
                min="0"
                max="59"
                step="1"
                value={minutesInput}
                onChange={(e) => setMinutesInput(e.target.value)}
                placeholder="0 хв"
                aria-label="Хвилини"
                className={`${inputClass} w-20`}
              />
            </div>

            <input
              type="text"
              maxLength={300}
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
        ) : error && !data ? (
          <p className="py-3 text-sm text-rose-600">
            {getFriendlyErrorMessage(error) || 'Не вдалося завантажити записи часу.'}
          </p>
        ) : worklogs.length === 0 ? (
          <p className="py-3 text-sm text-slate-400">Ще немає записів витраченого часу.</p>
        ) : (
          worklogs.map((log) => {
            const roleName = log.roleName || roleByUserId.get(log.userId);
            const canEditLog = canEditTask && log.userId === currentUserId;
            const canDeleteLog = canEditTask && (isAdmin || log.userId === currentUserId);

            if (editingWorkLogId === log.id) {
              return (
                <div key={log.id} className="py-2.5 flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editHoursInput}
                    onChange={(e) => setEditHoursInput(e.target.value)}
                    aria-label="Години"
                    className={`${inputClass} w-20`}
                  />
                  <input
                    type="number"
                    min="0"
                    max="59"
                    step="1"
                    value={editMinutesInput}
                    onChange={(e) => setEditMinutesInput(e.target.value)}
                    aria-label="Хвилини"
                    className={`${inputClass} w-20`}
                  />
                  <input
                    type="text"
                    maxLength={300}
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
                <span className="text-slate-500 flex-1 min-w-[8rem] break-words [overflow-wrap:anywhere]">
                  {log.comment?.trim() || '—'}
                </span>
                <span className="font-semibold text-emerald-600 whitespace-nowrap">
                  +{formatHoursMinutes(log.hoursSpent)}
                </span>

                {(canEditLog || canDeleteLog) && (
                  <div className="flex items-center gap-0.5">
                    {canEditLog && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(log)}
                        aria-label="Редагувати запис часу"
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDeleteLog && (
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => handleDelete(log.id)}
                        aria-label="Видалити запис часу"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    )}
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
