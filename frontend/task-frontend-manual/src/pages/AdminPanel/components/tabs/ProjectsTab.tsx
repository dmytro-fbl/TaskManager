import { useState } from 'react';
import { gql } from '@apollo/client';
import { useMutation, useQuery } from '@apollo/client/react';
import { useNavigate } from 'react-router-dom';
import { GET_ADMIN_PROJECTS } from '../../../../graphql/queries/project/projectQuery';
import { TOGGLE_PROJECT_ARCHIVE } from '../../../../graphql/mutations/project/projectMutation';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../../utils/errorHandler';
import { formatHoursMinutes } from '../../../../utils/timeFormat';
import { EyeIcon, LockIcon, TrashIcon, UnlockIcon } from '../../../../components/icons';
import { Badge, Button, Card, Modal, useToast } from '../../../../components/ui';

const DELETE_PROJECT = gql`
  mutation DeleteProject($projectId: UUID!) {
    deleteProject(projectId: $projectId)
  }
`;

interface AdminProject {
  id: string;
  title: string;
  description: string | null;
  budgetCap: number | null;
  status: string;
  isArchived: boolean;
  createdAt: string;
  ownerName: string;
  ownerEmail: string;
}

interface GetAdminProjectsData {
  adminProjects: AdminProject[];
}

type PendingProjectAction =
  | { type: 'archive'; project: AdminProject }
  | { type: 'delete'; project: AdminProject }
  | null;

export default function ProjectsTab() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [pendingAction, setPendingAction] = useState<PendingProjectAction>(null);

  const { data, loading, error, refetch } = useQuery<GetAdminProjectsData>(GET_ADMIN_PROJECTS, {
    fetchPolicy: 'network-only',
  });

  const [toggleArchive, { loading: archiving }] = useMutation(TOGGLE_PROJECT_ARCHIVE);
  const [deleteProject, { loading: deleting }] = useMutation(DELETE_PROJECT);

  const projects = data?.adminProjects ?? [];
  const isBusy = archiving || deleting;

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { type, project } = pendingAction;

    try {
      if (type === 'archive') {
        await toggleArchive({
          variables: {
            projectId: project.id,
            isArchived: !project.isArchived,
          },
        });
        showToast(project.isArchived ? 'Проєкт розархівовано' : 'Проєкт заархівовано');
      } else {
        await deleteProject({
          variables: { projectId: project.id },
        });
        showToast('Проєкт видалено');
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
        Завантаження проєктів...
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-4 text-sm text-rose-700 bg-rose-50 border-rose-200">
        {getFriendlyErrorMessage(error as CustomApolloError) ||
          'Не вдалося завантажити проєкти.'}
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Проєкти</h2>
        <Badge color="slate">{projects.length}</Badge>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 bg-slate-50 border-b border-slate-100">
            <tr>
              <th className="text-left font-medium px-3 py-2">Назва</th>
              <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">Власник</th>
              <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Бюджет</th>
              <th className="text-left font-medium px-3 py-2">Статус</th>
              <th className="text-right font-medium px-3 py-2">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                  Проєктів не знайдено
                </td>
              </tr>
            ) : (
              projects.map((project) => (
                <tr key={project.id} className="hover:bg-slate-50/50">
                  <td className="px-3 py-2 font-medium text-slate-900 max-w-[11rem] sm:max-w-[14rem]">
                    <div
                      className="truncate"
                      title={project.description ? `${project.title} — ${project.description}` : project.title}
                    >
                      {project.title}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-slate-600 hidden sm:table-cell max-w-[9rem]">
                    <div
                      className="truncate"
                      title={`${project.ownerName} (${project.ownerEmail})`}
                    >
                      {project.ownerName}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap hidden md:table-cell">
                    {project.budgetCap !== null && project.budgetCap > 0
                      ? formatHoursMinutes(project.budgetCap)
                      : 'Без ліміту'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <Badge color={project.isArchived ? 'slate' : 'emerald'}>
                      {project.isArchived ? 'Архів' : 'Активний'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/projects/${project.id}`)}
                        title="Переглянути проєкт"
                        aria-label={`Переглянути ${project.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'archive', project })}
                        title={project.isArchived ? 'Розархівувати' : 'Архівувати'}
                        aria-label={
                          project.isArchived
                            ? `Розархівувати ${project.title}`
                            : `Архівувати ${project.title}`
                        }
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          project.isArchived
                            ? 'text-emerald-600 hover:bg-emerald-50'
                            : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                        }`}
                      >
                        {project.isArchived ? (
                          <UnlockIcon className="w-4 h-4" />
                        ) : (
                          <LockIcon className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAction({ type: 'delete', project })}
                        title="Видалити проєкт"
                        aria-label={`Видалити ${project.title}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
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
          pendingAction?.type === 'delete'
            ? 'Видалення проєкту'
            : pendingAction?.project.isArchived
            ? 'Розархівування проєкту'
            : 'Архівування проєкту'
        }
        onClose={() => setPendingAction(null)}
      >
        {pendingAction && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {pendingAction.type === 'delete' ? (
                <>
                  Ви впевнені, що хочете видалити проєкт{' '}
                  <strong className="text-slate-900">{pendingAction.project.title}</strong>? Цю
                  дію неможливо скасувати.
                </>
              ) : (
                <>
                  Ви впевнені, що хочете{' '}
                  {pendingAction.project.isArchived ? 'розархівувати' : 'архівувати'} проєкт{' '}
                  <strong className="text-slate-900">{pendingAction.project.title}</strong>?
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
                variant={pendingAction.type === 'delete' ? 'danger' : 'primary'}
                className={
                  pendingAction.type === 'delete'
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
