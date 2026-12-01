import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { GET_USERS_QUERY } from '../../../../graphql/queries/user/userQuery';
import {
  TOGGLE_USER_ROLE,
  TOGGLE_USER_STATUS,
} from '../../../../graphql/mutations/user/userMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../../utils/errorHandler';
import type User from '../../../../types/User';
import { LockIcon, ShieldIcon, UnlockIcon } from '../../../../components/icons';
import { Badge, Button, Card, Modal, useToast } from '../../../../components/ui';

interface GetUserData {
  users: User[];
}

type PendingAction =
  | { type: 'role'; user: User }
  | { type: 'status'; user: User }
  | null;

export default function UsersTab() {
  const { showToast } = useToast();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const { data, loading, error, refetch } = useQuery<GetUserData>(GET_USERS_QUERY, {
    fetchPolicy: 'cache-and-network',
  });

  const [toggleRole, { loading: togglingRole }] = useMutation(TOGGLE_USER_ROLE);
  const [toggleStatus, { loading: togglingStatus }] = useMutation(TOGGLE_USER_STATUS);

  const users = data?.users ?? [];
  const isBusy = togglingRole || togglingStatus;

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { type, user } = pendingAction;

    try {
      if (type === 'role') {
        await toggleRole({
          variables: { userId: user.id, isAdmin: !user.isAdmin },
        });
        showToast(
          user.isAdmin
            ? `Права адміністратора знято для ${user.name}`
            : `Користувачу ${user.name} надано права адміністратора`,
        );
      } else {
        await toggleStatus({
          variables: { userId: user.id, isActive: !user.isActive },
        });
        showToast(
          user.isActive
            ? `Користувача ${user.name} заблоковано`
            : `Користувача ${user.name} розблоковано`,
        );
      }

      setPendingAction(null);
      await refetch();
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Помилка виконання дії.',
        'error',
      );
    }
  };

  if (loading && !data) {
    return (
      <Card className="p-6 text-sm text-slate-400">
        Завантаження користувачів...
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-4 text-sm text-red-600">
        {getFriendlyErrorMessage(error as CustomApolloError) ||
          'Не вдалося завантажити користувачів.'}
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Користувачі</h2>
        <Badge color="slate">{users.length}</Badge>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="text-left font-medium px-4 py-2.5">Ім&apos;я</th>
              <th className="text-left font-medium px-4 py-2.5">Email</th>
              <th className="text-left font-medium px-4 py-2.5">Роль</th>
              <th className="text-left font-medium px-4 py-2.5">Статус</th>
              <th className="text-right font-medium px-4 py-2.5">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  Користувачів не знайдено
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {user.name}
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {user.email}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge color={user.isAdmin ? 'blue' : 'slate'}>
                      {user.isAdmin ? 'Адмін' : 'Користувач'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge color={user.isActive ? 'emerald' : 'red'}>
                      {user.isActive ? 'Активний' : 'Заблокований'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: 'role', user })}
                      title={
                        user.isAdmin
                          ? 'Забрати права адміністратора'
                          : 'Зробити адміністратором'
                      }
                      aria-label={
                        user.isAdmin
                          ? `Забрати права адміністратора у ${user.name}`
                          : `Зробити ${user.name} адміністратором`
                      }
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        user.isAdmin
                          ? 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                          : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                      }`}
                    >
                      <ShieldIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: 'status', user })}
                      title={user.isActive ? 'Заблокувати' : 'Розблокувати'}
                      aria-label={
                        user.isActive
                          ? `Заблокувати ${user.name}`
                          : `Розблокувати ${user.name}`
                      }
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        user.isActive
                          ? 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                          : 'text-red-600 bg-red-50 hover:bg-red-100'
                      }`}
                    >
                      {user.isActive ? (
                        <LockIcon className="w-4 h-4" />
                      ) : (
                        <UnlockIcon className="w-4 h-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <Modal
        isOpen={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'role'
            ? 'Зміна ролі користувача'
            : 'Зміна статусу користувача'
        }
        onClose={() => setPendingAction(null)}
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {pendingAction.type === 'role' ? (
                <>
                  Ви впевнені, що хочете{' '}
                  {pendingAction.user.isAdmin
                    ? 'забрати права адміністратора у'
                    : 'надати права адміністратора користувачу'}{' '}
                  <strong className="text-slate-900">{pendingAction.user.name}</strong>?
                </>
              ) : (
                <>
                  Ви впевнені, що хочете{' '}
                  {pendingAction.user.isActive ? 'заблокувати' : 'розблокувати'} користувача{' '}
                  <strong className="text-slate-900">{pendingAction.user.name}</strong>?
                </>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setPendingAction(null)}
                disabled={isBusy}
              >
                Скасувати
              </Button>
              <Button
                variant={
                  pendingAction.type === 'status' && pendingAction.user.isActive
                    ? 'danger'
                    : 'primary'
                }
                className={
                  pendingAction.type === 'status' && pendingAction.user.isActive
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : ''
                }
                onClick={handleConfirmAction}
                disabled={isBusy}
              >
                {isBusy ? 'Зачекайте...' : 'Підтвердити'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
