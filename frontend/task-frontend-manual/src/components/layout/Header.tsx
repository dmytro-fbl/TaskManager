import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import { GET_ME_QUERY } from '../../graphql/queries/autorization/autorizationQueries';
import { LOGOUT_MUTATION } from '../../graphql/mutations/autorization/autorizationMutations';
import { CloseIcon, LogoMark, MenuIcon } from '../icons';
import { Button } from '../ui';

export interface GetMeData {
  me: {
    id: string;
    name: string;
    email?: string;
    isAdmin: boolean;
  } | null;
}

export default function Header() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const apolloClient = useApolloClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data } = useQuery<GetMeData>(GET_ME_QUERY);
  const [logout, { loading: logoutLoading }] = useMutation(LOGOUT_MUTATION);

  const currentUser = data?.me;

  const handleLogout = async () => {
    try {
      const accessToken = localStorage.getItem('accessToken');
      if (accessToken) {
        await logout();
      }
    } catch {
      // Clear local session even if remote revocation fails
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('userEmail');
      await apolloClient.clearStore();
      navigate('/login', { replace: true });
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Дашборд', match: (p: string) => p === '/dashboard' },
    { to: '/projects', label: 'Проєкти', match: (p: string) => p.startsWith('/projects') },
    ...(currentUser?.isAdmin
      ? [{ to: '/adminPanel', label: 'Адмін-панель', match: (p: string) => p.startsWith('/adminPanel') }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-6">
        <Link
          to="/dashboard"
          onClick={() => setMobileMenuOpen(false)}
          className="font-bold text-blue-600 flex items-center gap-2 shrink-0"
        >
          <LogoMark className="w-7 h-7" />
          <span>TaskTracker</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto hidden md:flex items-center gap-3 text-sm">
          {currentUser && (
            <div className="text-right leading-tight">
              <div className="font-medium text-slate-900">{currentUser.name}</div>
              <div className="text-xs text-slate-500">
                {currentUser.isAdmin ? 'Адміністратор' : 'Користувач'}
              </div>
            </div>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleLogout}
            disabled={logoutLoading}
          >
            Вийти
          </Button>
        </div>

        <button
          type="button"
          aria-label={mobileMenuOpen ? 'Закрити меню' : 'Відкрити меню'}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden ml-auto p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
        >
          {mobileMenuOpen ? <CloseIcon className="w-5 h-5" /> : <MenuIcon className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3 py-2 rounded-lg text-sm font-medium transition ${
                  active
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between px-3 py-1.5">
            <div className="text-sm leading-tight">
              <div className="font-medium text-slate-900">{currentUser?.name || 'Користувач'}</div>
              <div className="text-xs text-slate-500">
                {currentUser?.isAdmin ? 'Адміністратор' : 'Користувач'}
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              disabled={logoutLoading}
            >
              Вийти
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
