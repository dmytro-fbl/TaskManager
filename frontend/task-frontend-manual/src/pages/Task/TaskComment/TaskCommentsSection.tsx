import { useMemo, useState, type FormEvent } from 'react';
import { useLazyQuery, useMutation, useQuery } from '@apollo/client/react';
import {
  GET_TASK_COMMENTS,
  GET_TASK_COMMENT_VERSIONS,
} from '../../../graphql/queries/task/taskComment/taskCommentQueries';
import {
  CREATE_TASK_COMMENT,
  DELETE_TASK_COMMENT,
  UPDATE_TASK_COMMENT,
} from '../../../graphql/mutations/taskmut/taskComment/taskCommentMutations';
import { useAuth } from '../../../context/AuthContext';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import {
  ClockIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  MessageIcon,
  ReplyIcon,
  SendIcon,
  TrashIcon,
} from '../../../components/icons';
import { Button, Card, Modal, inputClass, useToast } from '../../../components/ui';

type Membership = {
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
};

interface TaskCommentsSectionProps {
  taskId: string;
  memberships: Membership[];
  canComment?: boolean;
}

interface TaskComment {
  id: string;
  taskId: string;
  authorId: string;
  parentCommentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string | null;
  isEdited: boolean;
  isDeleted: boolean;
}

interface TaskCommentVersion {
  id: string;
  commentId: string;
  previousBody: string;
  changedAt: string;
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function TaskCommentsSection({
  taskId,
  memberships,
  canComment = true,
}: TaskCommentsSectionProps) {
  const { user } = useAuth();
  const currentUserId = user?.id;
  const { showToast } = useToast();
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [visibleCount, setVisibleCount] = useState(10);
  const [revealedDeletedIds, setRevealedDeletedIds] = useState<string[]>([]);
  const [historyOpenId, setHistoryOpenId] = useState<string | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<TaskComment | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  const { data, loading, error: commentsError, refetch } = useQuery<{
    taskComments: TaskComment[];
  }>(GET_TASK_COMMENTS, {
    variables: { taskId },
    fetchPolicy: 'cache-and-network',
  });

  const [
    fetchVersions,
    { data: versionsData, loading: fetchingVersions, error: versionsError },
  ] = useLazyQuery<{
    taskCommentVersions: TaskCommentVersion[];
  }>(GET_TASK_COMMENT_VERSIONS, {
    fetchPolicy: 'network-only',
  });

  const [createComment, { loading: creating }] = useMutation(CREATE_TASK_COMMENT);
  const [updateComment, { loading: updating }] = useMutation(UPDATE_TASK_COMMENT);
  const [deleteComment, { loading: deleting }] = useMutation(DELETE_TASK_COMMENT);

  const comments = data?.taskComments ?? [];

  const sortedComments = useMemo(() => {
    const byId = new Set(comments.map((c) => c.id));
    const repliesByParent = new Map<string, TaskComment[]>();
    const roots: TaskComment[] = [];

    for (const comment of comments) {
      if (comment.parentCommentId && byId.has(comment.parentCommentId)) {
        const list = repliesByParent.get(comment.parentCommentId) ?? [];
        list.push(comment);
        repliesByParent.set(comment.parentCommentId, list);
      } else {
        roots.push(comment);
      }
    }

    const flattened: TaskComment[] = [];
    const visited = new Set<string>();

    const appendThread = (comment: TaskComment) => {
      if (visited.has(comment.id)) return;
      visited.add(comment.id);
      flattened.push(comment);
      const children = repliesByParent.get(comment.id) ?? [];
      for (const child of children) {
        appendThread(child);
      }
    };

    for (const root of roots) {
      appendThread(root);
    }
    for (const comment of comments) {
      appendThread(comment);
    }

    return flattened;
  }, [comments]);

  const visibleComments = sortedComments.slice(0, visibleCount);

  const getAuthorName = (authorId: string) => {
    const found = memberships.find((m) => m.userId === authorId || m.user?.id === authorId);
    return found?.user?.name || 'Користувач';
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    setCommentError(null);
    if (!newComment.trim()) return;

    try {
      await createComment({
        variables: {
          input: {
            taskId,
            parentCommentId: replyingTo,
            body: newComment.trim(),
          },
        },
      });
      setNewComment('');
      setReplyingTo(null);
      setVisibleCount((prev) => Math.max(prev, comments.length + 1));
      await refetch();
      showToast('Коментар додано');
    } catch (err) {
      setCommentError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося додати коментар.',
      );
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    setCommentError(null);
    if (!editBody.trim()) return;
    try {
      await updateComment({
        variables: {
          input: {
            commentId,
            body: editBody.trim(),
          },
        },
      });
      setEditingId(null);
      setEditBody('');
      setHistoryOpenId(null);
      await refetch();
      showToast('Коментар оновлено');
    } catch (err) {
      setCommentError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося оновити коментар.',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!commentToDelete) return;
    setCommentError(null);
    try {
      await deleteComment({
        variables: { input: { commentId: commentToDelete.id } },
      });
      setHistoryOpenId(null);
      setRevealedDeletedIds((prev) => prev.filter((id) => id !== commentToDelete.id));
      setCommentToDelete(null);
      await refetch();
      showToast('Коментар видалено');
    } catch (err) {
      setCommentError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося видалити коментар.',
      );
    }
  };

  const toggleDeletedVisibility = (commentId: string) => {
    setRevealedDeletedIds((prev) =>
      prev.includes(commentId) ? prev.filter((id) => id !== commentId) : [...prev, commentId],
    );
  };

  const toggleHistory = (commentId: string) => {
    if (historyOpenId === commentId) {
      setHistoryOpenId(null);
    } else {
      setHistoryOpenId(commentId);
      fetchVersions({ variables: { commentId } });
    }
  };

  return (
    <>
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <MessageIcon className="w-4 h-4 text-slate-500" />
          <h2 className="font-semibold text-slate-900">Обговорення</h2>
          <span className="text-xs text-slate-400">({comments.length})</span>
        </div>

        {commentError && (
          <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {commentError}
          </div>
        )}

        {loading && !data ? (
          <p className="py-4 text-sm text-slate-400">Завантаження обговорення...</p>
        ) : commentsError && !data ? (
          <p className="py-4 text-sm text-rose-600">
            {getFriendlyErrorMessage(commentsError) || 'Не вдалося завантажити коментарі.'}
          </p>
        ) : visibleComments.length === 0 ? (
          <p className="py-4 text-sm text-slate-400">
            Коментарів поки що немає. Почніть обговорення нижче.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleComments.map((comment) => {
              const isDeletedRevealed = revealedDeletedIds.includes(comment.id);
              const isHistoryOpen = historyOpenId === comment.id;
              const isAuthor = Boolean(currentUserId && currentUserId === comment.authorId);

              return (
                <div
                  key={comment.id}
                  className={
                    comment.parentCommentId
                      ? 'ml-5 sm:ml-7 pl-4 border-l-2 border-slate-200 py-2.5 text-sm'
                      : 'py-2.5 text-sm'
                  }
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {getAuthorName(comment.authorId)}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatTime(comment.createdAt)}
                    </span>
                    {comment.isEdited && editingId !== comment.id && (
                      <button
                        type="button"
                        onClick={() => toggleHistory(comment.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-blue-600 underline decoration-dotted cursor-pointer"
                      >
                        <ClockIcon className="w-3 h-3" />
                        <span>(редаговано)</span>
                      </button>
                    )}
                  </div>

                  {comment.isDeleted ? (
                    <div className="mt-1">
                      <button
                        type="button"
                        onClick={() => toggleDeletedVisibility(comment.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {isDeletedRevealed ? (
                          <EyeOffIcon className="w-3.5 h-3.5" />
                        ) : (
                          <EyeIcon className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isDeletedRevealed
                            ? 'Сховати видалений коментар'
                            : 'Показати видалений коментар'}
                        </span>
                      </button>
                      {isDeletedRevealed && (
                        <p className="mt-1 text-slate-400 italic whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {comment.body}
                        </p>
                      )}
                    </div>
                  ) : editingId === comment.id ? (
                    <div className="mt-2 space-y-2">
                      <input
                        type="text"
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEdit(comment.id);
                          }
                        }}
                        autoFocus
                        className={inputClass}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={updating || !editBody.trim()}
                          onClick={() => handleSaveEdit(comment.id)}
                        >
                          Зберегти
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                        >
                          Скасувати
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-slate-700 mt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">
                      {comment.body}
                    </p>
                  )}

                  {isHistoryOpen && (() => {
                    const commentVersions = (versionsData?.taskCommentVersions ?? []).filter(
                      (version) => version.commentId === comment.id,
                    );
                    return (
                      <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5 space-y-1.5 text-xs">
                        <div className="font-medium text-slate-500">Історія редагувань</div>
                        {fetchingVersions ? (
                          <div className="text-slate-400">Завантаження...</div>
                        ) : versionsError ? (
                          <div className="text-rose-600">
                            {getFriendlyErrorMessage(versionsError) ||
                              'Не вдалося завантажити історію редагувань.'}
                          </div>
                        ) : commentVersions.length > 0 ? (
                          commentVersions.map((version, index) => (
                            <div
                              key={version.id}
                              className="text-slate-600 break-words [overflow-wrap:anywhere]"
                            >
                              <span className="font-medium text-slate-400 mr-1.5">
                                v{index + 1} ({formatTime(version.changedAt)}):
                              </span>
                              {version.previousBody}
                            </div>
                          ))
                        ) : (
                          <div className="text-slate-400">Попередня версія недоступна</div>
                        )}
                      </div>
                    );
                  })()}

                  {canComment && !comment.isDeleted && editingId !== comment.id && (
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1.5">
                      {!comment.parentCommentId && (
                        <button
                          type="button"
                          onClick={() => setReplyingTo(comment.id)}
                          className="inline-flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                        >
                          <ReplyIcon className="w-3.5 h-3.5" />
                          <span>Відповісти</span>
                        </button>
                      )}
                      {isAuthor && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(comment.id);
                              setEditBody(comment.body);
                            }}
                            className="inline-flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                            <span>Редагувати</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCommentToDelete(comment)}
                            className="inline-flex items-center gap-1 hover:text-red-600 cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                            <span>Видалити</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {visibleCount < sortedComments.length && (
          <div className="pt-3 text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setVisibleCount((prev) => prev + 10)}
            >
              Показати ще коментарі ({sortedComments.length - visibleCount})
            </Button>
          </div>
        )}

        {canComment ? (
          <form onSubmit={handleSend} className="mt-4 pt-3 border-t border-slate-100 space-y-2">
            {replyingTo && (
              <div className="flex items-center justify-between text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg">
                <span>Відповідь на коментар</span>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="font-medium hover:underline cursor-pointer"
                >
                  Скасувати
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={replyingTo ? 'Написати відповідь...' : 'Написати коментар...'}
                className={inputClass}
              />
              <Button
                type="submit"
                variant="primary"
                disabled={!newComment.trim() || creating}
              >
                <SendIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Надіслати</span>
              </Button>
            </div>
          </form>
        ) : (
          <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400">
            Коментування вимкнено в режимі читання або для архівного проєкту.
          </p>
        )}
      </Card>

      <Modal
        isOpen={Boolean(commentToDelete)}
        title="Видалення коментаря"
        onClose={() => setCommentToDelete(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Ви впевнені, що хочете видалити цей коментар?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setCommentToDelete(null)}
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
    </>
  );
}
