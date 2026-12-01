import { useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import { ADD_USER_TO_PROJECT } from '../../../graphql/mutations/project/projectInviteMutations';
import { GET_PROJECT_MEMBERSHIPS } from '../../../graphql/queries/project/projectQuery';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../../utils/errorHandler';
import { Button, Card, Field, inputClass, useToast } from '../../../components/ui';

interface AddUserToProjectFormProps {
  projectId: string;
  onUserAdded?: () => void;
}

export function AddUserToProjectForm({
  projectId,
  onUserAdded,
}: AddUserToProjectFormProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [projectRole, setProjectRole] = useState('contributor');
  const [formError, setFormError] = useState<string | null>(null);

  const [addUser, { loading }] = useMutation(ADD_USER_TO_PROJECT, {
    refetchQueries: [{ query: GET_PROJECT_MEMBERSHIPS, variables: { projectId } }],
    awaitRefetchQueries: true,
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    try {
      await addUser({
        variables: {
          projectId,
          email: trimmedEmail,
          projectRole,
        },
      });
      setEmail('');
      setProjectRole('contributor');
      showToast('Учасника додано до проєкту');
      onUserAdded?.();
    } catch (err) {
      setFormError(
        getFriendlyErrorMessage(err as CustomApolloError) || 'Не вдалося додати користувача.',
      );
    }
  };

  return (
    <Card className="p-4 space-y-3">
      {formError && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
          {formError}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row sm:items-end gap-3"
      >
        <Field label="Email учасника" className="flex-1 min-w-[12rem]">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@corp.ua"
            className={inputClass}
          />
        </Field>

        <Field label="Системна роль" className="sm:w-44">
          <select
            value={projectRole}
            onChange={(e) => setProjectRole(e.target.value)}
            className={inputClass}
          >
            <option value="contributor">contributor</option>
            <option value="manager">manager</option>
          </select>
        </Field>

        <Button type="submit" variant="primary" disabled={loading}>
          {loading ? 'Додавання...' : 'Додати'}
        </Button>
      </form>
    </Card>
  );
}
