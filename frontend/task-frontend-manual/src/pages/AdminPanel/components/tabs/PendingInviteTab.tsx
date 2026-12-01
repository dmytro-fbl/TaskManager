import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { GET_PENDING_INVITES_QUERY } from '../../../../graphql/queries/user/userQuery';
import {
  DELETE_INVITE_MUTATION,
  GENERATE_INVITE_MUTATIONS,
} from '../../../../graphql/mutations/autorization/invateMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../../utils/errorHandler';
import {
  CheckIcon,
  CopyIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from '../../../../components/icons';
import { Badge, Button, Card, Field, Modal, inputClass, useToast } from '../../../../components/ui';

interface PendingUser {
  id: string;
  email: string;
  isAdmin: boolean;
  inviteToken: string;
  inviteExpiresAt: string;
  createdAt: string;
}

interface GetPendingInvitesData {
  pendingInviteUsers: PendingUser[];
}

interface GenerateInviteData {
  generateInvite: string;
}

function buildInviteLink(tokenOrLink: string): string {
  if (tokenOrLink.startsWith('http://') || tokenOrLink.startsWith('https://')) {
    return tokenOrLink;
  }
  return `${window.location.origin}/register?token=${tokenOrLink}`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function PendingInviteTab() {
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copiedModalLink, setCopiedModalLink] = useState(false);
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);
  const [inviteToDelete, setInviteToDelete] = useState<PendingUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useQuery<GetPendingInvitesData>(
    GET_PENDING_INVITES_QUERY,
    { fetchPolicy: 'cache-and-network' },
  );

  const [generateInvite, { loading: inviteLoading, error: inviteError }] =
    useMutation<GenerateInviteData>(GENERATE_INVITE_MUTATIONS);
  const [deleteInvite, { loading: deleting }] = useMutation(DELETE_INVITE_MUTATION);

  const pendingUsers = data?.pendingInviteUsers ?? [];

  const handleOpenModal = () => {
    setEmail('');
    setIsAdmin(false);
    setGeneratedLink(null);
    setCopiedModalLink(false);
    setIsModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setGeneratedLink(null);
    setCopiedModalLink(false);

    try {
      const response = await generateInvite({
        variables: { email: email.trim(), isAdmin },
      });
      const token = response.data?.generateInvite;
      if (token) {
        setGeneratedLink(buildInviteLink(token));
      }
      await refetch();
      showToast('Запрошення створено');
    } catch {
      // Displayed via inviteError
    }
  };

  const handleCopyLink = async (link: string, rowId?: string) => {
    try {
      await navigator.clipboard.writeText(link);
      if (rowId) {
        setCopiedRowId(rowId);
        window.setTimeout(() => {
          setCopiedRowId((curr) => (curr === rowId ? null : curr));
        }, 2000);
      } else {
        setCopiedModalLink(true);
      }
      showToast('Посилання скопійовано');
    } catch {
      showToast('Не вдалося скопіювати посилання в буфер обміну.', 'error');
    }
  };

  const handleRegenerate = async (userEmail: string, userIsAdmin: boolean) => {
    try {
      const response = await generateInvite({
        variables: { email: userEmail, isAdmin: userIsAdmin },
      });
      const token = response.data?.generateInvite;
      await refetch();
      if (token) {
        await handleCopyLink(buildInviteLink(token));
      }
      showToast('Нове посилання створено та скопійовано');
    } catch (err) {
      showToast(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося перегенерувати посилання.',
        'error',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!inviteToDelete) return;
    setDeleteError(null);
    try {
      await deleteInvite({ variables: { userId: inviteToDelete.id } });
      setInviteToDelete(null);
      await refetch();
      showToast('Запрошення видалено');
    } catch (err) {
      setDeleteError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити запрошення.',
      );
    }
  };

  if (loading && !data) {
    return (
      <Card className="p-6 text-sm text-slate-400">
        Завантаження запрошень...
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-4 text-sm text-rose-700 bg-rose-50 border-rose-200">
        {getFriendlyErrorMessage(error as CustomApolloError) ||
          'Не вдалося завантажити список запрошень.'}
      </Card>
    );
  }

  const modalErrorMessage = getFriendlyErrorMessage(
    inviteError as CustomApolloError | undefined,
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Очікують прийняття</h2>
        <Button variant="primary" size="sm" onClick={handleOpenModal}>
          <PlusIcon className="w-4 h-4" />
          <span>Відправити запрошення</span>
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="text-left font-medium px-3 py-2">Email</th>
              <th className="text-left font-medium px-3 py-2">Роль</th>
              <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">Діє до</th>
              <th className="text-right font-medium px-3 py-2">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pendingUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                  Немає активних або прострочених запрошень
                </td>
              </tr>
            ) : (
              pendingUsers.map((invite) => {
                const isExpired = new Date(invite.inviteExpiresAt).getTime() < Date.now();
                const link = buildInviteLink(invite.inviteToken);
                const isRowCopied = copiedRowId === invite.id;

                return (
                  <tr key={invite.id} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2 font-medium text-slate-900 max-w-[12rem] sm:max-w-[16rem]">
                      <div className="truncate" title={invite.email}>
                        {invite.email}
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge color={invite.isAdmin ? 'blue' : 'slate'}>
                        {invite.isAdmin ? 'admin' : 'user'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap hidden sm:table-cell">
                      {isExpired ? (
                        <Badge color="red">Прострочено</Badge>
                      ) : (
                        <span className="text-xs text-slate-600">
                          {formatDate(invite.inviteExpiresAt)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {isExpired ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={inviteLoading}
                            onClick={() => handleRegenerate(invite.email, invite.isAdmin)}
                          >
                            <RefreshIcon className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Перегенерувати</span>
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyLink(link, invite.id)}
                          >
                            {isRowCopied ? (
                              <>
                                <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700 hidden sm:inline">
                                  Скопійовано
                                </span>
                              </>
                            ) : (
                              <>
                                <CopyIcon className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Копіювати</span>
                              </>
                            )}
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setInviteToDelete(invite);
                          }}
                          title="Видалити запрошення"
                          aria-label={`Видалити запрошення для ${invite.email}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Card>

      <Modal
        isOpen={isModalOpen}
        title="Відправити запрошення"
        onClose={() => setIsModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {modalErrorMessage && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
              {modalErrorMessage}
            </div>
          )}

          <Field label="Email користувача *">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@corp.ua"
              disabled={Boolean(generatedLink)}
              className={inputClass}
            />
          </Field>

          <Field label="Системна роль">
            <select
              value={isAdmin ? 'admin' : 'user'}
              onChange={(e) => setIsAdmin(e.target.value === 'admin')}
              disabled={Boolean(generatedLink)}
              className={inputClass}
            >
              <option value="user">Користувач</option>
              <option value="admin">Адміністратор</option>
            </select>
          </Field>

          {generatedLink && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-medium text-emerald-800">
                <CheckIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Одноразове посилання створено</span>
              </div>
              <div className="text-xs text-emerald-700 break-all select-all">
                {generatedLink}
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => handleCopyLink(generatedLink)}
              >
                {copiedModalLink ? (
                  <>
                    <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Скопійовано</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="w-3.5 h-3.5" />
                    <span>Скопіювати посилання</span>
                  </>
                )}
              </Button>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
            >
              Закрити
            </Button>
            {!generatedLink && (
              <Button type="submit" variant="primary" disabled={inviteLoading}>
                {inviteLoading ? 'Генерація...' : 'Згенерувати'}
              </Button>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(inviteToDelete)}
        title="Видалення запрошення"
        onClose={() => setInviteToDelete(null)}
      >
        <div className="space-y-4">
          {deleteError && (
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {deleteError}
            </div>
          )}
          <p className="text-sm text-slate-600">
            Ви впевнені, що хочете видалити запрошення для{' '}
            <strong className="text-slate-900">{inviteToDelete?.email}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setInviteToDelete(null)}
              disabled={deleting}
            >
              Скасувати
            </Button>
            <Button
              variant="danger"
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? 'Видалення...' : 'Видалити'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
