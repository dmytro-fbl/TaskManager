import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  AuthProvider,
  useAuth,
} from './AuthContext';

const mockClearStore = vi.fn().mockResolvedValue([]);
const mockApolloQuery = vi.fn().mockResolvedValue({
  data: { me: { id: 'u-1', name: 'Olena', isAdmin: false } },
});
const mockLogoutMutation = vi.fn().mockResolvedValue({ data: { logout: true } });
const mockUseQuery = vi.fn();

vi.mock('@apollo/client/react', () => ({
  useApolloClient: () => ({
    clearStore: mockClearStore,
    query: mockApolloQuery,
  }),
  useMutation: () => [mockLogoutMutation],
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

function AuthHarness() {
  const { isAuthenticated, user, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? 'yes' : 'no'}</span>
      <span data-testid="user-name">{user?.name ?? 'none'}</span>
      <button
        type="button"
        onClick={() =>
          void login({
            accessToken: 'acc-1',
            refreshToken: 'ref-1',
            email: 'olena@test.com',
          })
        }
      >
        Login
      </button>
      <button type="button" onClick={() => void logout()}>
        Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    mockClearStore.mockClear();
    mockApolloQuery.mockClear();
    mockLogoutMutation.mockClear();
    mockUseQuery.mockReturnValue({
      data: { me: { id: 'u-1', name: 'Olena', isAdmin: false } },
      loading: false,
    });
  });

  it('starts unauthenticated when localStorage has no tokens and logs in cleanly', async () => {
    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    expect(screen.getByTestId('user-name')).toHaveTextContent('none');

    fireEvent.click(screen.getByText('Login'));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('yes');
    });
    expect(localStorage.getItem('accessToken')).toBe('acc-1');
    expect(localStorage.getItem('refreshToken')).toBe('ref-1');
    expect(localStorage.getItem('userEmail')).toBe('olena@test.com');
    expect(mockClearStore).toHaveBeenCalledTimes(1);
    expect(mockApolloQuery).toHaveBeenCalledTimes(1);
  });

  it('clears tokens and store on logout and on session-expired event', async () => {
    localStorage.setItem('accessToken', 'acc-1');
    localStorage.setItem('refreshToken', 'ref-1');
    localStorage.setItem('userEmail', 'olena@test.com');

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('yes');
    expect(screen.getByTestId('user-name')).toHaveTextContent('Olena');

    fireEvent.click(screen.getByText('Logout'));

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('no');
    });
    expect(mockLogoutMutation).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('accessToken')).toBeNull();

    // Simulate session expiration event while logged in
    localStorage.setItem('accessToken', 'acc-2');
    localStorage.setItem('refreshToken', 'ref-2');
    await act(async () => {
      window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
    });

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
