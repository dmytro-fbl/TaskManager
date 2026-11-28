import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { VERIFY_TOKEN_QUERY } from '../../graphql/queries/autorization/autorizationQueries';
import { COMPLETE_REGISTRATION_MUTATION } from '../../graphql/mutations/autorization/invateMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../utils/errorHandler';
import { AlertTriangleIcon, LogoMark } from '../../components/icons';
import { Button, Card, Field, inputClass, useToast } from '../../components/ui';

interface VerifyTokenResponse {
  verifyInviteToken: boolean;
}

interface CompleteRegResponse {
  completeRegistration: boolean;
}

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = searchParams.get('token') || '';

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const { data, loading, error } = useQuery<VerifyTokenResponse>(VERIFY_TOKEN_QUERY, {
    variables: { token },
    skip: !token,
  });

  const [completeReg, { loading: isSubmitting, error: submitError }] =
    useMutation<CompleteRegResponse>(COMPLETE_REGISTRATION_MUTATION);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (name.trim().length < 2) {
      setValidationError("Ім'я має містити щонайменше 2 символи.");
      return;
    }

    if (password.length < 6) {
      setValidationError('Пароль має містити щонайменше 6 символів.');
      return;
    }

    if (password !== confirmPassword) {
      setValidationError('Паролі не співпадають.');
      return;
    }

    try {
      const response = await completeReg({
        variables: {
          token,
          name: name.trim(),
          password,
        },
      });

      if (response.data?.completeRegistration) {
        showToast('Реєстрація успішна! Тепер ви можете увійти в систему.');
        navigate('/login');
      }
    } catch {
      // Displayed via submitError
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
        <Card className="w-full max-w-md p-6 text-center space-y-4">
          <div className="mx-auto w-10 h-10 rounded-full bg-red-50 text-red-600 grid place-items-center">
            <AlertTriangleIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Посилання не знайдено</h1>
            <p className="text-sm text-slate-500 mt-1">
              Для реєстрації потрібне дійсне запрошення від адміністратора.
            </p>
          </div>
          <Link to="/login" className="inline-block">
            <Button variant="secondary">Перейти до входу</Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-bg-main gap-3 px-4">
        <div className="animate-spin rounded-full h-9 w-9 border-3 border-slate-200 border-t-blue-600" />
        <p className="text-sm text-slate-500">Перевірка запрошення...</p>
      </div>
    );
  }

  if (error || !data?.verifyInviteToken) {
    const tokenError =
      getFriendlyErrorMessage(error as CustomApolloError | undefined) ||
      'Посилання-запрошення недійсне або термін його дії вичерпано.';

    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
        <Card className="w-full max-w-md p-6 text-center space-y-4">
          <div className="mx-auto w-10 h-10 rounded-full bg-red-50 text-red-600 grid place-items-center">
            <AlertTriangleIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Недійсне запрошення</h1>
            <p className="text-sm text-slate-500 mt-1">{tokenError}</p>
          </div>
          <Link to="/login" className="inline-block">
            <Button variant="secondary">Перейти до входу</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const submitErrorMessage = getFriendlyErrorMessage(
    submitError as CustomApolloError | undefined,
  );
  const displayedError = validationError || submitErrorMessage;

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="flex items-center gap-2.5 text-xl font-bold text-blue-600">
            <LogoMark className="w-8 h-8" />
            <span>TaskTracker</span>
          </div>
          <p className="text-sm text-slate-500">
            Заповніть дані для завершення реєстрації
          </p>
        </div>

        <Card className="p-6 sm:p-7">
          <h1 className="text-lg font-semibold text-slate-900 mb-5">Створення акаунту</h1>

          {displayedError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              <AlertTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Ваше ім'я">
              <input
                type="text"
                placeholder="Олена Коваль"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Пароль">
              <input
                type="password"
                placeholder="Мінімум 6 символів"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Підтвердження паролю">
              <input
                type="password"
                placeholder="Повторіть пароль"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className={inputClass}
              />
            </Field>

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full mt-2 py-2.5"
            >
              {isSubmitting ? 'Реєструємо...' : 'Зареєструватись'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
