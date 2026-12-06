import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Adminguard from './components/layout/AdminGuard';
import ProtectedRoute from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Card } from './components/ui';

const LoginPage = lazy(() => import('./pages/Login/LoginPage'));
const RegisterPage = lazy(() => import('./pages/Register/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage'));
const AdminPanelPage = lazy(() => import('./pages/AdminPanel/AdminPanelPage'));
const ProjectsPage = lazy(() => import('./pages/Project/ProjectPage'));
const ProjectDetailsPage = lazy(() =>
  import('./pages/Dashboard/Project/ProjectDetailsPage').then((m) => ({
    default: m.ProjectDetailsPage,
  })),
);
const TaskDetailsPage = lazy(() => import('./pages/Task/TaskPage'));

function PageFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="animate-spin rounded-full h-9 w-9 border-4 border-slate-200 border-t-blue-600" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-main px-4">
      <Card className="p-8 max-w-md w-full text-center space-y-4">
        <div className="text-4xl font-bold text-slate-300">404</div>
        <h1 className="text-lg font-semibold text-slate-900">Сторінку не знайдено</h1>
        <p className="text-sm text-slate-500">
          Запитана адреса не існує або була переміщена.
        </p>
        <div className="pt-1">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition"
          >
            На головну
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<MainLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                <Route path="/projects/:projectId/tasks/:taskId" element={<TaskDetailsPage />} />
                <Route element={<Adminguard />}>
                  <Route path="/adminPanel" element={<AdminPanelPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
