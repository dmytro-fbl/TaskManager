import { FolderIcon, MailIcon, UsersIcon } from '../../../components/icons';
import type { AdminTabType } from '../AdminPanelPage';

interface AdminSidebarProps {
  activeTab: AdminTabType;
  setActiveTab: (tab: AdminTabType) => void;
}

export default function AdminSidebar({ activeTab, setActiveTab }: AdminSidebarProps) {
  const navItems: {
    id: AdminTabType;
    label: string;
    Icon: typeof UsersIcon;
  }[] = [
    { id: 'users', label: 'Користувачі', Icon: UsersIcon },
    { id: 'invites', label: 'Запрошення', Icon: MailIcon },
    { id: 'projects', label: 'Проєкти', Icon: FolderIcon },
  ];

  return (
    <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
      {navItems.map(({ id, label, Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2.5 text-left px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition cursor-pointer ${
              active
                ? 'bg-blue-50 text-blue-600'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
