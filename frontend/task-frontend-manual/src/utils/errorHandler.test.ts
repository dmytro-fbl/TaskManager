import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';
import { getFriendlyErrorMessage } from './errorHandler';

describe('getFriendlyErrorMessage', () => {
  it('returns null when error is null or undefined', () => {
    expect(getFriendlyErrorMessage(undefined)).toBeNull();
    expect(getFriendlyErrorMessage(null)).toBeNull();
  });

  it('returns connection error message when legacy networkError is present', () => {
    const message = getFriendlyErrorMessage({
      message: 'Network error',
      networkError: new Error('ECONNREFUSED'),
    });

    expect(message).toContain("Не вдалося зв'язатись з сервером");
  });

  it('returns first GraphQL error message for Apollo v4 CombinedGraphQLErrors', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'Проєкт в архіві.' }, { message: 'Друге повідомлення' }],
    });

    expect(getFriendlyErrorMessage(error)).toBe('Проєкт в архіві.');
  });

  it('returns first GraphQL error message when legacy graphQLErrors is present', () => {
    const message = getFriendlyErrorMessage({
      message: 'GraphQL wrapper',
      graphQLErrors: [{ message: 'Проєкт в архіві.' }, { message: 'Друге повідомлення' }],
    });

    expect(message).toBe('Проєкт в архіві.');
  });

  it('maps Apollo v4 ServerError HTTP status codes to friendly messages', () => {
    const rateLimitError = new ServerError('Too Many Requests', {
      response: new Response('', { status: 429 }),
      bodyText: '',
    });
    const unavailableError = new ServerError('Service Unavailable', {
      response: new Response('', { status: 503 }),
      bodyText: '',
    });
    const unauthError = new ServerError('Unauthorized', {
      response: new Response('', { status: 401 }),
      bodyText: '',
    });

    expect(getFriendlyErrorMessage(rateLimitError)).toContain('Забагато запитів');
    expect(getFriendlyErrorMessage(unavailableError)).toBe(
      'Сервер тимчасово недоступний. Спробуйте пізніше.',
    );
    expect(getFriendlyErrorMessage(unauthError)).toContain('Сесія завершилась');
  });

  it('maps cross-browser fetch network errors to friendly server unavailable text', () => {
    expect(getFriendlyErrorMessage(new TypeError('Failed to fetch'))).toBe(
      'Сервер тимчасово недоступний. Спробуйте пізніше.',
    );
    expect(
      getFriendlyErrorMessage(new TypeError('NetworkError when attempting to fetch resource.')),
    ).toBe('Сервер тимчасово недоступний. Спробуйте пізніше.');
    expect(getFriendlyErrorMessage(new TypeError('Load failed'))).toBe(
      'Сервер тимчасово недоступний. Спробуйте пізніше.',
    );
  });

  it('handles missing message, empty string, and non-object inputs safely', () => {
    expect(getFriendlyErrorMessage({ message: 'Кастомна помилка' })).toBe('Кастомна помилка');
    expect(getFriendlyErrorMessage({ message: '' })).toBe(
      'Сталася невідома помилка. Спробуйте ще раз.',
    );
    expect(getFriendlyErrorMessage({})).toBe('Сталася невідома помилка. Спробуйте ще раз.');
    expect(getFriendlyErrorMessage(42)).toBe('Сталася невідома помилка. Спробуйте ще раз.');
  });
});
