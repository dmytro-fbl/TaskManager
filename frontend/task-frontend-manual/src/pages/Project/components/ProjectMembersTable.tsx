import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { UPDATE_PROJECT_MEMBER_ROLE } from '../../../graphql/mutations/project/projectRoleMutations';
import { REMOVE_PROJECT_MEMBER } from '../../../graphql/mutations/project/projectMutation';
import { useAuth } from '../../../context/AuthContext';
import {
  GET_PROJECT_MEMBERSHIPS,
  GET_PROJECT_ROLES,
} from '../../../graphql/queries/project/projectQuery';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { Badge, Button, Card, Modal, compactSelectClass, useToast } from '../../../components/ui';
import type { ProjectRole } from './ProjectRolesPanel';

interface ProjectMembership {
  id: string;
  projectId: string;
  userId: string;
  projectRole: string;
  roleLabelId?: string | null;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    isAdmin: boolean;
  };
}

interface ProjectMembersTableProps {
  projectId: string;
  projectOwnerId?: string | null;
  isArchived?: boolean;
}

export function ProjectMembersTable({
  projectId,
  projectOwnerId = null,
  isArchived = false,
}: ProjectMembersTableProps) {
  const { showToast } = useToast();
  const [memberToRemove, setMemberToRemove] = useState<ProjectMembership | null>(null);

  const { data, loading, error, refetch } = useQuery<{
    projectMemberships: ProjectMembership[];
  }>(GET_PROJECT_MEMBERSHIPS, {
    variables: { projectId },
    fetchPolicy: 'cache-and-network',
  });

  const { data: rolesData } = useQuery<{ projectRoles: ProjectRole[] }>(
    GET_PROJECT_ROLES,
    {
      variables: { projectId },
      fetchPolicy: 'cache-and-network',
    },
  );

  const { user: currentUser } = useAuth();

  const [updateRole, { loading: updating }] = useMutation(UPDATE_PROJECT_MEMBER_ROLE);
  const [removeMember, { loading: removing }] = useMutation(REMOVE_PROJECT_MEMBER);

  const memberships = data?.projectMemberships ?? [];
  const roles = rolesData?.projectRoles ?? [];
  const currentUserId = currentUser?.id ?? null;
  const isAdmin = currentUser?.isAdmin ?? false;

  const currentUserMembership = memberships.find((m) => m.userId === currentUserId);
  const canManageRoles =
    !isArchived &&
    (isAdmin ||
      Boolean(projectOwnerId && projectOwnerId === currentUserId) ||
      currentUserMembership?.projectRole === 'manager');

  const getRoleLabelName = (roleLabelId?: string | null) => {
    if (!roleLabelId) return null;
    return roles.find((r) => r.id === roleLabelId)?.name ?? null;
  };

  const handleChangeSystemRole = async (membership: ProjectMembership, newRole: string) => {
    if (newRole === membership.projectRole) return;
    if (!canManageRoles) {
      showToast('Лише менеджер або адміністратор може змінювати ролі учасників.', 'error');
      return;
    }
    if (membership.userId === currentUserId) {
      showToast('Ви не можете змінювати власну роль у проєкті.', 'error');
      return;
    }

    try {
      await updateRole({
        variables: {
          projectId,
          userId: membership.userId,
          projectRole: newRole,
          roleLabelId: membership.roleLabelId ?? null,
        },
      });
      await refetch();
      showToast('Системну роль оновлено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося оновити роль.',
        'error',
      );
    }
  };

  const handleChangeCustomRole = async (
    membership: ProjectMembership,
    newRoleLabelId: string,
  ) => {
    if (!canManageRoles) return;

    try {
      await updateRole({
        variables: {
          projectId,
          userId: membership.userId,
          projectRole: membership.projectRole,
          roleLabelId: newRoleLabelId || null,
        },
      });
      await refetch();
      showToast('Спеціалізацію учасника оновлено');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося змінити кастомну роль.',
        'error',
      );
    }
  };

  const handleConfirmRemove = async () => {
    if (!memberToRemove) return;
    try {
      await removeMember({
        variables: {
          projectId,
          memberUserId: memberToRemove.userId,
        },
      });
      setMemberToRemove(null);
      await refetch();
      showToast('Учасника видалено з проєкту');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити учасника.',
        'error',
      );
    }
  };

  if (loading && !data) {
    return (
      <Card className="p-6 text-sm text-slate-400">
        Завантаження списку учасників...
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-4 text-sm text-red-600">
        {getFriendlyErrorMessage(error as CustomApolloError) ||
          'Не вдалося завантажити учасників проєкту.'}
      </Card>
    );
  }

  if (memberships.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        У проєкті поки що немає учасників.
      </Card>
    );
  }

  return (
    <>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Ім&apos;я</th>
              <th className="text-left font-medium px-4 py-2.5">Email</th>
              <th className="text-left font-medium px-4 py-2.5">Роль у проєкті</th>
              <th className="text-left font-medium px-4 py-2.5">Кастомна роль</th>
              <th className="text-right font-medium px-4 py-2.5">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {memberships.map((membership) => {
              const isSelf = membership.userId === currentUserId;
              const isOwner = Boolean(projectOwnerId && membership.userId === projectOwnerId);
              const roleLabel = getRoleLabelName(membership.roleLabelId);

              return (
                <tr key={membership.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {membership.user.name}
                    {isSelf && (
                      <span className="ml-1.5 text-xs font-normal text-slate-400">(ви)</span>
                    )}
                    {isOwner && (
                      <span className="ml-1.5 text-xs font-normal text-blue-600">(власник)</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {membership.user.email}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {canManageRoles && !isSelf && !isOwner ? (
                      <select
                        disabled={updating}
                        value={membership.projectRole}
                        onChange={(e) => handleChangeSystemRole(membership, e.target.value)}
                        className={compactSelectClass}
                      >
                        <option value="manager">manager</option>
                        <option value="contributor">contributor</option>
                      </select>
                    ) : (
                      <Badge color={membership.projectRole === 'manager' ? 'blue' : 'slate'}>
                        {membership.projectRole}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {canManageRoles ? (
                      <select
                        disabled={updating}
                        value={membership.roleLabelId ?? ''}
                        onChange={(e) => handleChangeCustomRole(membership, e.target.value)}
                        className={compactSelectClass}
                      >
                        <option value="">Без ролі</option>
                        {roles.map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                    ) : roleLabel ? (
                      <Badge color="blue">{roleLabel}</Badge>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canManageRoles && !isSelf && !isOwner ? (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={removing}
                        onClick={() => setMemberToRemove(membership)}
                      >
                        Видалити
                      </Button>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Modal
        isOpen={Boolean(memberToRemove)}
        title="Видалення учасника"
        onClose={() => setMemberToRemove(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Ви впевнені, що хочете видалити користувача{' '}
            <strong className="text-slate-900">{memberToRemove?.user.name}</strong> (
            {memberToRemove?.user.email}) із проєкту?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setMemberToRemove(null)}
              disabled={removing}
            >
              Скасувати
            </Button>
            <Button
              variant="danger"
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={handleConfirmRemove}
              disabled={removing}
            >
              {removing ? 'Видалення...' : 'Видалити'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
