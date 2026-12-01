import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApolloClient, InMemoryCache, HttpLink, createHttpLink, from, Observable } from '@apollo/client'
import { setContext } from '@apollo/client/link/context';
import { ApolloProvider } from '@apollo/client/react'
import { onError } from '@apollo/client/link/error';
import App from './App.tsx'
import './index.css'
import { ToastProvider } from './components/ui'
import {
  AUTH_SESSION_EXPIRED_EVENT,
  AuthProvider,
  clearStoredSession,
} from './context/AuthContext.tsx'

const GRAPHQL_URI = import.meta.env.VITE_API_URL || 'https://localhost:7190/graphql';

const httpLink = createHttpLink({
  uri: GRAPHQL_URI,
});

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem('accessToken');
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    }
  }
});

let isRefreshing = false;
let pendingRequests: (() => void)[] = [];

const resolvePendingRequests = () => {
  pendingRequests.forEach((callback) => callback());
  pendingRequests = [];
};

const errorLink = onError((errorOptions: any) => {
  const { graphQLErrors, networkError, operation, forward, error, result } = errorOptions;

  const actualGraphQLErrors = graphQLErrors || result?.errors || error?.errors;
  const errorMessage = error?.message || networkError?.message || "";

  let isUnauthorized = false;

  if (actualGraphQLErrors) {
    isUnauthorized = actualGraphQLErrors.some((err: any) => {
      const code = err.extensions?.code;
      const msg = err.message?.toLowerCase() || '';
      return code === 'AUTH_NOT_AUTHENTICATED' || code === 'HC0014' || msg.includes('not authorized') || msg.includes('401');
    });

    if (!isUnauthorized && errorMessage.toLowerCase().includes('not authorized')) {
      isUnauthorized = true;
    }

    if (isUnauthorized) {
      return new Observable((observer) => {

        if (isRefreshing) {
          pendingRequests.push(() => {
            const oldHeaders = operation.getContext().headers;
            operation.setContext({
              headers: { ...oldHeaders, authorization: `Bearer ${localStorage.getItem('accessToken')}` },
            });
            forward(operation).subscribe({
              next: observer.next.bind(observer),
              error: observer.error.bind(observer),
              complete: observer.complete.bind(observer),
            });
          });
          return;
        }

        isRefreshing = true;

        const notifySessionExpired = () => {
          clearStoredSession();
          window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
        };

        const refreshToken = localStorage.getItem('refreshToken');
        const email = localStorage.getItem('userEmail');

        if (!refreshToken || !email) {
          notifySessionExpired();
          isRefreshing = false;
          observer.error(error ?? new Error('Missing refresh token'));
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
            variables: { email, refreshToken }
          })
        })
          .then(res => res.json())
          .then(res => {
            const newTokens = res.data?.refreshToken;

            if (newTokens?.accessToken && newTokens?.refreshToken) {
              localStorage.setItem('accessToken', newTokens.accessToken);
              localStorage.setItem('refreshToken', newTokens.refreshToken);

              const oldHeaders = operation.getContext().headers;
              operation.setContext({
                headers: { ...oldHeaders, authorization: `Bearer ${newTokens.accessToken}` },
              });

              forward(operation).subscribe({
                next: observer.next.bind(observer),
                error: observer.error.bind(observer),
                complete: observer.complete.bind(observer),
              });

              resolvePendingRequests();
            } else {
              pendingRequests = [];
              notifySessionExpired();
              observer.error(error ?? new Error('Failed to refresh session'));
            }
          })
          .catch(err => {
            pendingRequests = [];
            notifySessionExpired();
            observer.error(err);
          })
          .finally(() => {
            isRefreshing = false;
          });
      });
    }
  }
});

const client = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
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