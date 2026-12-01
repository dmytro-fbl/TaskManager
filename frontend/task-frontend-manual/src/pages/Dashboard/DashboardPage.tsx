import { useAuth } from '../../context/AuthContext';
import { DashboardStatsCard } from '../../components/Dashboard/DashboardStats';
import { MyProjectsSection } from '../../components/Dashboard/MyProjectsSection';
import { AvailableProjectsSection } from '../../components/Dashboard/AvailableProjectsSection';
import { ManagerProjectsSection } from '../../components/Dashboard/ManagerProjectsSection';

export default function DashboardPage() {
  const { user } = useAuth();
  const firstName = user?.name?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {firstName ? `Доброго дня, ${firstName}` : 'Доброго дня'}
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Огляд ваших проєктів та витраченого часу
        </p>
      </div>

      <DashboardStatsCard />
      <MyProjectsSection />
      <ManagerProjectsSection />
      <AvailableProjectsSection />
    </div>
  );
}
