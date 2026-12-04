import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import AdminGuard from './AdminGuard';

const mockUseAuth = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('AdminGuard', () => {
  it('shows loading spinner while user profile is loading', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true });

    const { container } = render(
      <MemoryRouter initialEntries={['/adminPanel']}>
        <Routes>
          <Route element={<AdminGuard />}>
            <Route path="/adminPanel" element={<div>Admin Panel</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
  });

  it('redirects non-admin users to /dashboard', () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1', name: 'User', isAdmin: false },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={['/adminPanel']}>
        <Routes>
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
          <Route element={<AdminGuard />}>
            <Route path="/adminPanel" element={<div>Admin Panel</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
    expect(screen.queryByText('Admin Panel')).not.toBeInTheDocument();
  });

  it('renders admin route when user is admin', () => {
    mockUseAuth.mockReturnValue({
      user: { id: '1', name: 'Admin', isAdmin: true },
      loading: false,
    });

    render(
      <MemoryRouter initialEntries={['/adminPanel']}>
        <Routes>
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
          <Route element={<AdminGuard />}>
            <Route path="/adminPanel" element={<div>Admin Panel</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Panel')).toBeInTheDocument();
  });
});
