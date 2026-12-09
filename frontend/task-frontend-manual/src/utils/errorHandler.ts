import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';

export interface CustomApolloError {
  message?: string;
  networkError?: unknown;
  graphQLErrors?: ReadonlyArray<{ message: string }>;
  errors?: ReadonlyArray<{ message: string }>;
  statusCode?: number;
}

const NETWORK_ERROR_PATTERNS = [
  'failed to fetch',
  'networkerror',
  'load failed',
  'network request failed',
  'econnrefused',
];

function isNetworkFailureMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return NETWORK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

function getServerStatusMessage(statusCode: number): string {
  if (statusCode === 429) {
    return 'Забагато запитів. Спробуйте знову через хвилину.';
  }
  if (statusCode === 401) {
    return 'Сесія завершилась. Увійдіть у систему повторно.';
  }
  if (statusCode >= 500) {
    return 'Сервер тимчасово недоступний. Спробуйте пізніше.';
  }
  return "Не вдалося зв'язатись з сервером. Перевірте підключення до інтернету або спробуйте пізніше";
}

export const getFriendlyErrorMessage = (error: unknown): string | null => {
  if (error == null) return null;

  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (!trimmed) return 'Сталася невідома помилка. Спробуйте ще раз.';
    return isNetworkFailureMessage(trimmed)
      ? 'Сервер тимчасово недоступний. Спробуйте пізніше.'
      : trimmed;
  }

  if (CombinedGraphQLErrors.is(error) && error.errors.length > 0) {
    return error.errors[0].message;
  }

  if (ServerError.is(error)) {
    return getServerStatusMessage(error.statusCode);
  }

  if (typeof error !== 'object') {
    return 'Сталася невідома помилка. Спробуйте ще раз.';
  }

  const candidate = error as CustomApolloError;

  if (candidate.networkError) {
    return "Не вдалося зв'язатись з сервером. Перевірте підключення до інтернету або спробуйте пізніше";
  }

  if (Array.isArray(candidate.errors) && candidate.errors.length > 0 && candidate.errors[0]?.message) {
    return candidate.errors[0].message;
  }

  if (
    Array.isArray(candidate.graphQLErrors) &&
    candidate.graphQLErrors.length > 0 &&
    candidate.graphQLErrors[0]?.message
  ) {
    return candidate.graphQLErrors[0].message;
  }

  if (typeof candidate.statusCode === 'number') {
    return getServerStatusMessage(candidate.statusCode);
  }

  const rawMessage = typeof candidate.message === 'string' ? candidate.message : '';

  if (rawMessage && isNetworkFailureMessage(rawMessage)) {
    return 'Сервер тимчасово недоступний. Спробуйте пізніше.';
  }

  return rawMessage || 'Сталася невідома помилка. Спробуйте ще раз.';
};
