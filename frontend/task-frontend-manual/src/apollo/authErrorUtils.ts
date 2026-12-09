import type { ApolloLink } from '@apollo/client/link';
import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors';

const UNAUTHENTICATED_CODES = new Set(['AUTH_NOT_AUTHENTICATED', 'HC0014']);

interface GraphQLErrorLike {
  extensions?: {
    code?: unknown;
  };
}

function getGraphQLErrors(
  error: unknown,
  result?: ApolloLink.Result,
): ReadonlyArray<GraphQLErrorLike> {
  if (CombinedGraphQLErrors.is(error)) {
    return error.errors;
  }
  if (result?.errors && Array.isArray(result.errors)) {
    return result.errors;
  }
  return [];
}

/**
 * Returns true only for authentication failures (HTTP 401 or HotChocolate unauthenticated codes),
 * explicitly excluding 403 / AUTH_NOT_AUTHORIZED permission errors to avoid refresh loops.
 */
export function isAuthExpiredError(error: unknown, result?: ApolloLink.Result): boolean {
  if (ServerError.is(error)) {
    return error.statusCode === 401;
  }

  const gqlErrors = getGraphQLErrors(error, result);
  if (gqlErrors.length === 0) {
    return false;
  }

  return gqlErrors.some((gqlError) => {
    const code = gqlError.extensions?.code;
    return typeof code === 'string' && UNAUTHENTICATED_CODES.has(code);
  });
}
