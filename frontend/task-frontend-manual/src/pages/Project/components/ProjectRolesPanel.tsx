import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { GET_PROJECT_ROLES } from '../../../graphql/queries/project/projectQuery';
import {
  CREATE_PROJECT_ROLE,
  DELETE_PROJECT_ROLE,
  UPDATE_PROJECT_ROLE,
} from '../../../graphql/mutations/project/projectRoleMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { CheckIcon, CloseIcon, EditIcon } from '../../../components/icons';
import { Button, Card, inputClass, useToast } from '../../../components/ui';

export interface ProjectRole {
  id: string;
  projectId?: string;
  name: string;
}

interface ProjectRolesPanelProps {
  projectId: string;
  isArchived?: boolean;
  canManageRoles?: boolean;
}

export function ProjectRolesPanel({
  projectId,
  isArchived = false,
  canManageRoles = false,
}: ProjectRolesPanelProps) {
  const { showToast } = useToast();
  const [newRoleName, setNewRoleName] = useState('');
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editingRoleName, setEditingRoleName] = useState('');
  const [roleError, setRoleError] = useState<string | null>(null);

  const { data, loading } = useQuery<{ projectRoles: ProjectRole[] }>(GET_PROJECT_ROLES, {
    variables: { projectId },
    fetchPolicy: 'cache-and-network',
  });

  const [createRole, { loading: creating }] = useMutation(CREATE_PROJECT_ROLE, {
    refetchQueries: [{ query: GET_PROJECT_ROLES, variables: { projectId } }],
  });

  const [updateRole, { loading: updating }] = useMutation(UPDATE_PROJECT_ROLE, {
    refetchQueries: [{ query: GET_PROJECT_ROLES, variables: { projectId } }],
  });

  const [deleteRole, { loading: deleting }] = useMutation(DELETE_PROJECT_ROLE, {
    refetchQueries: [{ query: GET_PROJECT_ROLES, variables: { projectId } }],
  });

  const roles = data?.projectRoles ?? [];
  const disabled = isArchived || !canManageRoles;

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setRoleError(null);
    const trimmed = newRoleName.trim();
    if (!trimmed || disabled) return;

    try {
      await createRole({ variables: { projectId, name: trimmed } });
      setNewRoleName('');
      showToast('Роль створено');
    } catch (err) {
      setRoleError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося створити роль.',
      );
    }
  };

  const handleStartEdit = (role: ProjectRole) => {
    if (disabled) return;
    setRoleError(null);
    setEditingRoleId(role.id);
    setEditingRoleName(role.name);
  };

  const handleSaveEdit = async (roleId: string) => {
    setRoleError(null);
    const trimmed = editingRoleName.trim();
    if (!trimmed) return;

    try {
      await updateRole({ variables: { projectId, roleId, newName: trimmed } });
      setEditingRoleId(null);
      setEditingRoleName('');
      showToast('Роль перейменовано');
    } catch (err) {
      setRoleError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося оновити роль.',
      );
    }
  };

  const handleDelete = async (roleId: string) => {
    if (disabled) return;
    setRoleError(null);

    try {
      await deleteRole({ variables: { projectId, roleId } });
      if (editingRoleId === roleId) {
        setEditingRoleId(null);
      }
      showToast('Роль видалено');
    } catch (err) {
      setRoleError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити роль.',
      );
    }
  };

  return (
    <Card className="p-5">
      <div className="mb-3">
        <h3 className="font-semibold text-slate-900">Кастомні ролі проєкту</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Використовуються як спеціалізації учасників у проєкті та завданнях
        </p>
      </div>

      {roleError && (
        <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          {roleError}
        </div>
      )}

      {loading && !data ? (
        <div className="h-8 w-48 bg-slate-100 rounded animate-pulse" />
      ) : roles.length === 0 ? (
        <p className="text-sm text-slate-400">Ролей ще не додано.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {roles.map((role) =>
            editingRoleId === role.id ? (
              <div
                key={role.id}
                className="inline-flex items-center gap-1 bg-white border border-blue-300 rounded-lg px-2 py-1"
              >
                <input
                  type="text"
                  value={editingRoleName}
                  onChange={(e) => setEditingRoleName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveEdit(role.id);
                    } else if (e.key === 'Escape') {
                      setEditingRoleId(null);
                    }
                  }}
                  className="text-sm text-slate-900 w-32 focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleSaveEdit(role.id)}
                  aria-label="Зберегти роль"
                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded cursor-pointer"
                >
                  <CheckIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRoleId(null)}
                  aria-label="Скасувати редагування"
                  className="p-1 text-slate-400 hover:bg-slate-100 rounded cursor-pointer"
                >
                  <CloseIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span
                key={role.id}
                className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg pl-2.5 pr-1 py-1 text-sm text-slate-700"
              >
                <span>{role.name}</span>
                {!disabled && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(role)}
                      aria-label={`Перейменувати роль ${role.name}`}
                      className="p-1 text-slate-400 hover:text-blue-600 rounded transition cursor-pointer"
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleDelete(role.id)}
                      aria-label={`Видалити роль ${role.name}`}
                      className="p-1 text-slate-400 hover:text-red-600 rounded transition cursor-pointer"
                    >
                      <CloseIcon className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </span>
            ),
          )}
        </div>
      )}

      {!disabled && (
        <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2 mt-4 max-w-md">
          <input
            type="text"
            value={newRoleName}
            onChange={(e) => setNewRoleName(e.target.value)}
            placeholder="Назва нової ролі..."
            className={inputClass}
          />
          <Button type="submit" variant="secondary" disabled={creating || !newRoleName.trim()}>
            {creating ? 'Створення...' : 'Створити'}
          </Button>
        </form>
      )}
    </Card>
  );
}
