import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@apollo/client/react';
import { VERIFY_TOKEN_QUERY } from '../../graphql/queries/autorization/autorizationQueries';
import { COMPLETE_REGISTRATION_MUTATION } from '../../graphql/mutations/autorization/invateMutations';
import { getFriendlyErrorMessage, type CustomApolloError } from '../../utils/errorHandler';
import { Button, Card, Field, inputClass, useToast } from '../../components/ui';

interface VerifyTokenResponse {
  verifyInviteToken: string;
}

interface CompleteRegResponse {
  completeRegistration: boolean;
}

function extractInviteToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  try {
    const parsedUrl = new URL(trimmed);
    return parsedUrl.searchParams.get('token')?.trim() || trimmed;
  } catch {
    const match = trimmed.match(/[?&]token=([^&]+)/i);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim();
    }
    return trimmed;
  }
}

export default function RegisterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const token = searchParams.get('token')?.trim() || '';

  const [inviteInput, setInviteInput] = useState('');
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

  const handleApplyInvite = (event: FormEvent) => {
    event.preventDefault();
    const extracted = extractInviteToken(inviteInput);
    if (!extracted) return;
    setSearchParams({ token: extracted });
  };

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

  const headerBrand = (
    <div className="text-center space-y-1.5">
      <div className="text-2xl font-bold tracking-tight text-blue-600">TaskTracker</div>
      <p className="text-sm text-slate-500">
        Реєстрація за одноразовим запрошенням адміністратора
      </p>
    </div>
  );

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-main px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          {headerBrand}

          <Card className="p-6 sm:p-7">
            <h1 className="text-lg font-semibold text-slate-900 mb-2">
              Реєстрація акаунту
            </h1>
            <p className="text-sm text-slate-500 mb-5">
              Вставте код запрошення або повне посилання, отримане від адміністратора.
            </p>

            <form onSubmit={handleApplyInvite} className="space-y-4">
              <Field label="Код або посилання запрошення">
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="https://.../register?token=... або код"
                  required
                  className={inputClass}
                />
              </Field>

              <Button
                type="submit"
                variant="primary"
                disabled={!inviteInput.trim()}
                className="w-full py-2.5"
              >
                Продовжити реєстрацію
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 text-center text-sm text-slate-500">
              Вже маєте акаунт?{' '}
              <Link to="/login" className="font-medium text-blue-600 hover:underline">
                Увійти
              </Link>
            </div>
          </Card>
        </div>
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
        <div className="w-full max-w-md space-y-6">
          {headerBrand}

          <Card className="p-6 sm:p-7 space-y-4">
            <h1 className="text-lg font-semibold text-slate-900">Недійсне запрошення</h1>
            <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {tokenError}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setInviteInput('');
                  setSearchParams({});
                }}
              >
                Ввести інший код
              </Button>
              <Link to="/login" className="ml-auto">
                <Button variant="ghost">Перейти до входу</Button>
              </Link>
            </div>
          </Card>
        </div>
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
        {headerBrand}

        <Card className="p-6 sm:p-7">
          <h1 className="text-lg font-semibold text-slate-900 mb-1">Створення акаунту</h1>
          <p className="text-xs text-slate-500 mb-5">
            Email: <span className="font-medium text-slate-700">{data.verifyInviteToken}</span>
          </p>

          {displayedError && (
            <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {displayedError}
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

          <div className="mt-5 pt-4 border-t border-slate-100 text-center text-sm text-slate-500">
            Вже маєте акаунт?{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:underline">
              Увійти
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
