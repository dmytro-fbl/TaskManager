import type { BadgeColor } from '../../../components/ui';

export interface ProjectTask {
  id: string;
  projectId: string;
  authorId: string;
  assigneeIds: string[];
  statusId: string;
  title: string;
  notes?: string | null;
  priority: string;
  startDate?: string | null;
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectStatus {
  id: string;
  name: string;
  category: string;
  color?: string | null;
  sortOrder: number;
  isFinal: boolean;
}

export interface TaskBoardMembership {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
    isAdmin: boolean;
  };
}

export interface ProjectRole {
  id: string;
  name: string;
}

export const PRIORITY_META: Record<string, { label: string; color: BadgeColor }> = {
  critical: { label: 'Критичний', color: 'red' },
  high: { label: 'Високий', color: 'amber' },
  medium: { label: 'Середній', color: 'blue' },
  low: { label: 'Низький', color: 'slate' },
};

export function getPriorityMeta(priority: string): { label: string; color: BadgeColor } {
  return (
    PRIORITY_META[priority.toLowerCase()] ?? {
      label: priority,
      color: 'slate',
    }
  );
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}
