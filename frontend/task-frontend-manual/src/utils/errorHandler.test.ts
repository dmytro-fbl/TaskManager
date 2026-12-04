import { describe, expect, it } from 'vitest';
import { getFriendlyErrorMessage } from './errorHandler';

describe('getFriendlyErrorMessage', () => {
  it('returns null when error is undefined', () => {
    expect(getFriendlyErrorMessage(undefined)).toBeNull();
  });

  it('returns connection error message when networkError is present', () => {
    const message = getFriendlyErrorMessage({
      message: 'Network error',
      networkError: new Error('ECONNREFUSED'),
    });

    expect(message).toContain("Не вдалося зв'язатись з сервером");
  });

  it('returns first GraphQL error message when present', () => {
    const message = getFriendlyErrorMessage({
      message: 'GraphQL wrapper',
      graphQLErrors: [{ message: 'Проєкт в архіві.' }, { message: 'Друге повідомлення' }],
    });

    expect(message).toBe('Проєкт в архіві.');
  });

  it('maps Failed to fetch message to friendly server unavailable text', () => {
    const message = getFriendlyErrorMessage({
      message: 'TypeError: Failed to fetch',
    });

    expect(message).toBe('Сервер тимчасово недоступний. Спробуйте пізніше.');
  });

  it('falls back to raw message or default unknown message', () => {
    expect(getFriendlyErrorMessage({ message: 'Кастомна помилка' })).toBe('Кастомна помилка');
    expect(getFriendlyErrorMessage({ message: '' })).toBe('Сталася невідома помилка. Спробуйте ще раз.');
  });
});
