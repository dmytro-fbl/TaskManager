import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';
import { describe, expect, it } from 'vitest';
import { isAuthExpiredError } from './authErrorUtils';

describe('isAuthExpiredError', () => {
  it('returns true for HTTP 401 ServerError', () => {
    const error = new ServerError('Unauthorized', {
      response: new Response('', { status: 401 }),
      bodyText: '',
    });

    expect(isAuthExpiredError(error)).toBe(true);
  });

  it('returns false for HTTP 403 and 500 ServerErrors', () => {
    const forbidden = new ServerError('Forbidden', {
      response: new Response('', { status: 403 }),
      bodyText: '',
    });
    const serverError = new ServerError('Internal Server Error', {
      response: new Response('', { status: 500 }),
      bodyText: '',
    });

    expect(isAuthExpiredError(forbidden)).toBe(false);
    expect(isAuthExpiredError(serverError)).toBe(false);
  });

  it('returns true for HotChocolate AUTH_NOT_AUTHENTICATED and HC0014 GraphQL errors', () => {
    const unauth = new CombinedGraphQLErrors({
      errors: [
        {
          message: 'The current user is not authorized to access this resource.',
          extensions: { code: 'AUTH_NOT_AUTHENTICATED' },
        },
      ],
    });
    const hc0014 = new CombinedGraphQLErrors({
      errors: [{ message: 'Unauthenticated', extensions: { code: 'HC0014' } }],
    });

    expect(isAuthExpiredError(unauth)).toBe(true);
    expect(isAuthExpiredError(hc0014)).toBe(true);
  });

  it('returns false for AUTH_NOT_AUTHORIZED (403) even when message contains "not authorized"', () => {
    const forbidden = new CombinedGraphQLErrors({
      errors: [
        {
          message: 'The current user is not authorized to access this resource.',
          extensions: { code: 'AUTH_NOT_AUTHORIZED' },
        },
      ],
    });

    expect(isAuthExpiredError(forbidden)).toBe(false);
  });

  it('reads errors from raw GraphQL result fallback when error is not CombinedGraphQLErrors', () => {
    expect(
      isAuthExpiredError(new Error('Wrapper'), {
        errors: [{ message: 'Auth failed', extensions: { code: 'AUTH_NOT_AUTHENTICATED' } }],
      }),
    ).toBe(true);

    expect(
      isAuthExpiredError(new Error('Not authorized'), {
        errors: [{ message: 'Not authorized', extensions: { code: 'AUTH_NOT_AUTHORIZED' } }],
      }),
    ).toBe(false);
  });
});
