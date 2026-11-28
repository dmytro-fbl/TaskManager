import { useMemo, useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import {
  ASSIGN_USER_TO_TASK,
  REMOVE_USER_FROM_TASK,
  UPDATE_TASK_ASSIGNMENT,
} from '../../../graphql/mutations/taskmut/taskMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import {
  decimalToHoursAndMinutes,
  formatHoursMinutes,
  hoursAndMinutesToDecimal,
} from '../../../utils/timeFormat';
import { CheckIcon, CloseIcon, EditIcon, PlusIcon, TrashIcon } from '../../../components/icons';
import { Badge, Button, Card, inputClass, useToast } from '../../../components/ui';

export interface TaskAssignmentItem {
  userId: string;
  userName: string;
  roleId?: string | null;
  roleName?: string | null;
  estimatedHours: number;
}

interface MemberOption {
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface RoleOption {
  id: string;
  name: string;
}

interface TaskAssignmentsCardProps {
  taskId: string;
  assignments: TaskAssignmentItem[];
  memberships: MemberOption[];
  roles: RoleOption[];
  canEditTask: boolean;
  onUpdated: () => Promise<void> | void;
}

function parseNonNegativeInt(raw: string): number {
  if (!raw.trim()) return 0;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? Math.floor(num) : NaN;
}

export function TaskAssignmentsCard({
  taskId,
  assignments,
  memberships,
  roles,
  canEditTask,
  onUpdated,
}: TaskAssignmentsCardProps) {
  const { showToast } = useToast();

  const [actionError, setActionError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedHours, setSelectedHours] = useState('1');
  const [selectedMinutes, setSelectedMinutes] = useState('0');

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editRoleId, setEditRoleId] = useState('');
  const [editHours, setEditHours] = useState('');
  const [editMinutes, setEditMinutes] = useState('');

  const [assignUser, { loading: assigning }] = useMutation(ASSIGN_USER_TO_TASK);
  const [updateAssignment, { loading: updating }] = useMutation(UPDATE_TASK_ASSIGNMENT);
  const [removeUser, { loading: removing }] = useMutation(REMOVE_USER_FROM_TASK);

  const availableMembers = useMemo(() => {
    const assignedIds = new Set(assignments.map((a) => a.userId));
    return memberships.filter((m) => !assignedIds.has(m.userId));
  }, [assignments, memberships]);

  const handleAssignSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setActionError(null);

    const h = parseNonNegativeInt(selectedHours);
    const m = parseNonNegativeInt(selectedMinutes);
    if (!selectedUserId || Number.isNaN(h) || Number.isNaN(m) || m > 59) {
      setActionError('Оберіть учасника та вкажіть коректні години і хвилини (0–59).');
      return;
    }

    const totalDecimal = hoursAndMinutesToDecimal(h, m);
    if (totalDecimal <= 0) {
      setActionError('Оцінка часу має бути більшою за 0 хвилин.');
      return;
    }

    try {
      await assignUser({
        variables: {
          taskId,
          userId: selectedUserId,
          roleId: selectedRoleId || null,
          estimatedHours: totalDecimal,
        },
      });
      setSelectedUserId('');
      setSelectedRoleId('');
      setSelectedHours('1');
      setSelectedMinutes('0');
      setIsAdding(false);
      await onUpdated();
      showToast('Учасника додано до завдання');
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося додати учасника.',
      );
    }
  };

  const handleStartEdit = (assignment: TaskAssignmentItem) => {
    const { hours, minutes } = decimalToHoursAndMinutes(assignment.estimatedHours);
    setActionError(null);
    setEditingUserId(assignment.userId);
    setEditRoleId(assignment.roleId || '');
    setEditHours(String(hours));
    setEditMinutes(String(minutes));
  };

  const handleSaveEdit = async (userId: string) => {
    setActionError(null);
    const h = parseNonNegativeInt(editHours);
    const m = parseNonNegativeInt(editMinutes);
    if (Number.isNaN(h) || Number.isNaN(m) || m > 59) {
      setActionError('Вкажіть цілі години та хвилини (0–59).');
      return;
    }

    const totalDecimal = hoursAndMinutesToDecimal(h, m);
    if (totalDecimal <= 0) {
      setActionError('Оцінка часу має бути більшою за 0 хвилин.');
      return;
    }

    try {
      await updateAssignment({
        variables: {
          taskId,
          userId,
          estimatedHours: totalDecimal,
          roleId: editRoleId || null,
        },
      });
      setEditingUserId(null);
      await onUpdated();
      showToast('Призначення оновлено');
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося оновити призначення.',
      );
    }
  };

  const handleRemove = async (userId: string) => {
    setActionError(null);
    try {
      await removeUser({ variables: { taskId, userId } });
      if (editingUserId === userId) {
        setEditingUserId(null);
      }
      await onUpdated();
      showToast('Учасника знято із завдання');
    } catch (err) {
      setActionError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити учасника.',
      );
    }
  };

  return (
    <Card className="p-4">
      <h3 className="font-semibold text-sm text-slate-900 mb-3">Команда завдання</h3>

      {actionError && (
        <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          {actionError}
        </div>
      )}

      {assignments.length === 0 ? (
        <p className="text-xs text-slate-400">Виконавців ще не призначено.</p>
      ) : (
        <div className="space-y-2">
          {assignments.map((assignment) =>
            editingUserId === assignment.userId ? (
              <div
                key={assignment.userId}
                className="border border-blue-200 bg-blue-50/30 rounded-lg p-2.5 space-y-2 text-sm"
              >
                <div className="font-medium text-slate-900">{assignment.userName}</div>
                <select
                  value={editRoleId}
                  onChange={(e) => setEditRoleId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Без ролі</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editHours}
                    onChange={(e) => setEditHours(e.target.value)}
                    placeholder="Год"
                    aria-label="Години"
                    className={inputClass}
                  />
                  <input
                    type="number"
                    min="0"
                    max="59"
                    step="1"
                    value={editMinutes}
                    onChange={(e) => setEditMinutes(e.target.value)}
                    placeholder="Хв"
                    aria-label="Хвилини"
                    className={inputClass}
                  />
                </div>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleSaveEdit(assignment.userId)}
                    aria-label="Зберегти зміни"
                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg cursor-pointer"
                  >
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setEditingUserId(null);
                    }}
                    aria-label="Скасувати"
                    className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={assignment.userId}
                className="flex items-center gap-2 border border-slate-200/80 rounded-lg px-3 py-2 text-sm"
              >
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-900 truncate">
                    {assignment.userName}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <Badge color={assignment.roleName ? 'blue' : 'slate'}>
                      {assignment.roleName || 'Без ролі'}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {formatHoursMinutes(assignment.estimatedHours)}
                    </span>
                  </div>
                </div>

                {canEditTask && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(assignment)}
                      aria-label={`Редагувати ${assignment.userName}`}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() => handleRemove(assignment.userId)}
                      aria-label={`Зняти ${assignment.userName}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ),
          )}
        </div>
      )}

      {canEditTask && availableMembers.length > 0 && (
        <div className="mt-3">
          {!isAdding ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setActionError(null);
                setIsAdding(true);
              }}
              className="w-full"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Додати учасника</span>
            </Button>
          ) : (
            <form
              onSubmit={handleAssignSubmit}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                required
                className={inputClass}
              >
                <option value="">Оберіть учасника...</option>
                {availableMembers.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.user.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className={inputClass}
              >
                <option value="">Без ролі</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={selectedHours}
                  onChange={(e) => setSelectedHours(e.target.value)}
                  placeholder="Год"
                  aria-label="Години"
                  className={inputClass}
                />
                <input
                  type="number"
                  min="0"
                  max="59"
                  step="1"
                  value={selectedMinutes}
                  onChange={(e) => setSelectedMinutes(e.target.value)}
                  placeholder="Хв"
                  aria-label="Хвилини"
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setActionError(null);
                    setIsAdding(false);
                  }}
                >
                  Скасувати
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={assigning}>
                  {assigning ? 'Додавання...' : 'Додати'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
