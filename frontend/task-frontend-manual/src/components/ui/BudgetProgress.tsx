import { formatHoursMinutes } from '../../utils/timeFormat';

interface BudgetProgressProps {
  usedHours: number;
  budgetHours?: number | null;
  hideLabels?: boolean;
}

export function ProgressBar({
  percentage,
  color,
}: {
  percentage: number;
  color?: 'emerald' | 'amber' | 'red' | 'blue';
}) {
  const resolvedColor =
    color ?? (percentage > 100 ? 'red' : percentage >= 80 ? 'amber' : 'emerald');

  const barColorClasses = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    blue: 'bg-blue-600',
  };

  return (
    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColorClasses[resolvedColor]}`}
        style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
      />
    </div>
  );
}

export function BudgetProgress({
  usedHours,
  budgetHours,
  hideLabels = false,
}: BudgetProgressProps) {
  const safeBudget = budgetHours && budgetHours > 0 ? budgetHours : 0;
  const percentage = safeBudget > 0 ? Math.round((usedHours / safeBudget) * 100) : 0;

  const textColor =
    percentage > 100
      ? 'text-red-600'
      : percentage >= 80
      ? 'text-amber-600'
      : 'text-emerald-600';

  if (safeBudget === 0) {
    return (
      <div className="w-full">
        {!hideLabels && (
          <div className="flex justify-between gap-2 text-xs text-slate-500 mb-1">
            <span>{formatHoursMinutes(usedHours)}</span>
            <span className="text-slate-400">Без ліміту</span>
          </div>
        )}
        <ProgressBar percentage={0} color="blue" />
      </div>
    );
  }

  return (
    <div className="w-full">
      {!hideLabels && (
        <div className="flex justify-between gap-2 text-xs text-slate-500 mb-1">
          <span className="truncate">
            {formatHoursMinutes(usedHours)} / {formatHoursMinutes(safeBudget)}
          </span>
          <span className={`font-medium shrink-0 ${textColor}`}>{percentage}%</span>
        </div>
      )}
      <ProgressBar percentage={percentage} />
    </div>
  );
}
