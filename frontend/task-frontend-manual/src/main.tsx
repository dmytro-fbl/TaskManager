import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ApolloClient,
  ApolloLink,
  HttpLink,
  InMemoryCache,
  Observable,
} from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { ErrorLink } from '@apollo/client/link/error';
import { ApolloProvider } from '@apollo/client/react';
import App from './App.tsx';
import './index.css';
import { ToastProvider } from './components/ui';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  AuthProvider,
  clearStoredSession,
} from './context/AuthContext.tsx';
import { isAuthExpiredError } from './apollo/authErrorUtils.ts';

const GRAPHQL_URI = import.meta.env.VITE_API_URL || 'https://localhost:7190/graphql';

const httpLink = new HttpLink({
  uri: GRAPHQL_URI,
});

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('accessToken');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

interface PendingRequest {
  resolve: () => void;
  reject: (err: unknown) => void;
}

let isRefreshing = false;
let pendingRequests: PendingRequest[] = [];

const resolvePendingRequests = () => {
  const requests = pendingRequests;
  pendingRequests = [];
  requests.forEach((req) => req.resolve());
};

const rejectPendingRequests = (err: unknown) => {
  const requests = pendingRequests;
  pendingRequests = [];
  requests.forEach((req) => req.reject(err));
};

const notifySessionExpired = () => {
  clearStoredSession();
  window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
};

const errorLink = new ErrorLink(({ error, result, operation, forward }) => {
  if (!isAuthExpiredError(error, result)) {
    return;
  }

  const context = operation.getContext();
  if (context._authRetried) {
    return;
  }

  return new Observable((observer) => {
    let innerSubscription: { unsubscribe: () => void } | null = null;
    let queuedRequest: PendingRequest | null = null;

    const retryOperation = () => {
      const currentContext = operation.getContext();
      const latestToken = localStorage.getItem('accessToken');
      operation.setContext({
        ...currentContext,
        _authRetried: true,
        headers: {
          ...currentContext.headers,
          authorization: latestToken ? `Bearer ${latestToken}` : '',
        },
      });

      innerSubscription = forward(operation).subscribe({
        next: (value) => observer.next(value),
        error: (err) => observer.error(err),
        complete: () => observer.complete(),
      });
    };

    if (isRefreshing) {
      queuedRequest = {
        resolve: retryOperation,
        reject: (err) => observer.error(err),
      };
      pendingRequests.push(queuedRequest);

      return () => {
        if (queuedRequest) {
          pendingRequests = pendingRequests.filter((item) => item !== queuedRequest);
        }
        innerSubscription?.unsubscribe();
      };
    }

    isRefreshing = true;

    const refreshToken = localStorage.getItem('refreshToken');
    const email = localStorage.getItem('userEmail');

    if (!refreshToken || !email) {
      const sessionError = error ?? new Error('Missing refresh token');
      isRefreshing = false;
      notifySessionExpired();
      rejectPendingRequests(sessionError);
      observer.error(sessionError);
      return;
    }

    fetch(GRAPHQL_URI, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `
          mutation Refresh($email: String!, $refreshToken: String!) {
            refreshToken(email: $email, refreshToken: $refreshToken) {
              accessToken
              refreshToken
            }
          }
        `,
        variables: { email, refreshToken },
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Refresh request failed with HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((payload) => {
        const newTokens = payload?.data?.refreshToken;

        if (newTokens?.accessToken && newTokens?.refreshToken) {
          localStorage.setItem('accessToken', newTokens.accessToken);
          localStorage.setItem('refreshToken', newTokens.refreshToken);

          isRefreshing = false;
          retryOperation();
          resolvePendingRequests();
        } else {
          const refreshFailedError = error ?? new Error('Failed to refresh session');
          isRefreshing = false;
          notifySessionExpired();
          rejectPendingRequests(refreshFailedError);
          observer.error(refreshFailedError);
        }
      })
      .catch((networkErr) => {
        // Transient network / 5xx errors must not wipe stored session tokens
        isRefreshing = false;
        rejectPendingRequests(networkErr);
        observer.error(networkErr);
      });

    return () => {
      innerSubscription?.unsubscribe();
    };
  });
});

const client = new ApolloClient({
  link: ApolloLink.from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache(),
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </ApolloProvider>
  </StrictMode>,
);
