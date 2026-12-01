import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@apollo/client/react';
import { LOGIN_MUTATION } from '../../graphql/mutations/autorization/autorizationMutations';
import { useAuth } from '../../context/AuthContext';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../utils/errorHandler';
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
  const navigate = useNavigate();
  const { login } = useAuth();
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
        await login({ accessToken, refreshToken, email });
        navigate('/dashboard', { replace: true });
      }
    } catch {
      // Error is handled via Apollo error state
    }
  };

  const errorMessage = getFriendlyErrorMessage(error as CustomApolloError | undefined);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1.5">
          <div className="text-2xl font-bold tracking-tight text-blue-600">
            TaskTracker
          </div>
          <p className="text-sm text-slate-500">
            Увійдіть у свій обліковий запис для роботи з проєктами
          </p>
        </div>

        <Card className="p-6 sm:p-7">
          <h1 className="text-lg font-semibold text-slate-900 mb-5">Вхід у систему</h1>

          {errorMessage && (
            <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {errorMessage}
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

          <div className="mt-5 pt-4 border-t border-slate-100 text-center text-sm text-slate-500">
            Маєте запрошення?{' '}
            <Link to="/register" className="font-medium text-blue-600 hover:underline">
              Перейти до реєстрації
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
