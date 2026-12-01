import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';
import Adminguard from './components/layout/AdminGuard';
import ProtectedRoute from './components/ProtectedRoute';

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

export default function App() {
  return (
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
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}