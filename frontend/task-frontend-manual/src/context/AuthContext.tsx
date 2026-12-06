import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { GET_ME_QUERY } from '../graphql/queries/autorization/autorizationQueries';
import { LOGOUT_MUTATION } from '../graphql/mutations/autorization/autorizationMutations';

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  isAdmin: boolean;
}

interface GetMeResponse {
  me: AuthUser | null;
}

interface LoginTokens {
  accessToken: string;
  refreshToken: string;
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (tokens: LoginTokens) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';

function hasStoredTokens(): boolean {
  return Boolean(localStorage.getItem('accessToken') && localStorage.getItem('refreshToken'));
}

export function clearStoredSession(): void {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('userEmail');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const apolloClient = useApolloClient();
  const [hasSession, setHasSession] = useState<boolean>(() => hasStoredTokens());

  const { data, loading: meLoading } = useQuery<GetMeResponse>(GET_ME_QUERY, {
    skip: !hasSession,
    fetchPolicy: 'cache-first',
  });

  const [logoutMutation] = useMutation(LOGOUT_MUTATION);

  const handleSessionExpired = useCallback(async () => {
    clearStoredSession();
    setHasSession(false);
    await apolloClient.clearStore();
  }, [apolloClient]);

  useEffect(() => {
    const onExpired = () => {
      void handleSessionExpired();
    };
    const onStorage = (event: StorageEvent) => {
      if (
        (event.key === 'accessToken' || event.key === 'refreshToken' || event.key === null) &&
        !hasStoredTokens()
      ) {
        void handleSessionExpired();
      }
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener('storage', onStorage);
    };
  }, [handleSessionExpired]);

  const login = useCallback(
    async ({ accessToken, refreshToken, email }: LoginTokens) => {
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('userEmail', email);
      await apolloClient.clearStore();
      try {
        await apolloClient.query({
          query: GET_ME_QUERY,
          fetchPolicy: 'network-only',
        });
        setHasSession(true);
      } catch (err) {
        clearStoredSession();
        setHasSession(false);
        await apolloClient.clearStore();
        throw err;
      }
    },
    [apolloClient],
  );

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('accessToken')) {
        await logoutMutation();
      }
    } catch {
      // Clear local session even if remote revocation fails
    } finally {
      clearStoredSession();
      setHasSession(false);
      await apolloClient.clearStore();
    }
  }, [apolloClient, logoutMutation]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: hasSession ? (data?.me ?? null) : null,
      isAuthenticated: hasSession,
      loading: hasSession && meLoading && !data?.me,
      login,
      logout,
    }),
    [hasSession, data?.me, meLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
