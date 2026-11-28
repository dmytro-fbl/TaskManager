import { useQuery } from '@apollo/client/react';
import { GET_ME_QUERY } from '../../graphql/queries/autorization/autorizationQueries';
import type { GetMeData } from '../../components/layout/Header';
import { DashboardStatsCard } from '../../components/Dashboard/DashboardStats';
import { MyProjectsSection } from '../../components/Dashboard/MyProjectsSection';
import { AvailableProjectsSection } from '../../components/Dashboard/AvailableProjectsSection';
import { ManagerProjectsSection } from '../../components/Dashboard/ManagerProjectsSection';

export default function DashboardPage() {
  const { data } = useQuery<GetMeData>(GET_ME_QUERY);
  const firstName = data?.me?.name?.trim().split(/\s+/)[0];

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
