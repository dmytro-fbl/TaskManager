import { useState, type FormEvent } from 'react';
import { useMutation } from '@apollo/client/react';
import { LOGIN_MUTATION } from '../../graphql/mutations/autorization/autorizationMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../utils/errorHandler';
import { AlertTriangleIcon, LogoMark } from '../../components/icons';
import { Button, Card, Field, inputClass } from '../../components/ui';

interface LoginData {
  login: {
    accessToken: string;
    refreshToken: string;
  };
}

interface LoginVars {
  email: string;
  password: string;
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loginFunc, { loading, error }] = useMutation<LoginData, LoginVars>(LOGIN_MUTATION);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const response = await loginFunc({
        variables: { email, password },
      });

      if (response.data?.login) {
        const { accessToken, refreshToken } = response.data.login;
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('userEmail', email);
        window.location.href = '/dashboard';
      }
    } catch {
      // Error is handled via Apollo error state
    }
  };

  const errorMessage = getFriendlyErrorMessage(error as CustomApolloError | undefined);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="flex items-center gap-2.5 text-xl font-bold text-blue-600">
            <LogoMark className="w-8 h-8" />
            <span>TaskTracker</span>
          </div>
          <p className="text-sm text-slate-500">
            Увійдіть у свій обліковий запис для роботи з проєктами
          </p>
        </div>

        <Card className="p-6 sm:p-7">
          <h1 className="text-lg font-semibold text-slate-900 mb-5">Вхід у систему</h1>

          {errorMessage && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Email">
              <input
                type="email"
                placeholder="name@corp.ua"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Пароль">
              <input
                type="password"
                placeholder="Введіть пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Button
              type="submit"
              variant="primary"
              disabled={loading}
              className="w-full mt-2 py-2.5"
            >
              {loading ? 'Вхід...' : 'Увійти'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
