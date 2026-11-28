import { useState } from 'react';
import AdminSidebar from './components/AdminSidebar';
import UsersTab from './components/tabs/UsersTab';
import PendingInviteTab from './components/tabs/PendingInviteTab';
import ProjectsTab from './components/tabs/ProjectsTab';

export type AdminTabType = 'users' | 'invites' | 'projects';

export default function AdminPanelPage() {
  const [activeTab, setActiveTab] = useState<AdminTabType>('users');

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Адмін-панель</h1>

      <div className="grid md:grid-cols-[13rem_1fr] gap-4 items-start">
        <AdminSidebar activeTab={activeTab} setActiveTab={setActiveTab} />

        <div className="min-w-0">
          {activeTab === 'users' && <UsersTab />}
          {activeTab === 'invites' && <PendingInviteTab />}
          {activeTab === 'projects' && <ProjectsTab />}
        </div>
      </div>
    </div>
  );
}
