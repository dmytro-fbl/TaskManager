import type { ReactNode } from 'react';

interface FieldProps {
  label: string;
  error?: string | null;
  className?: string;
  children: ReactNode;
}

export function Field({ label, error, className = '', children }: FieldProps) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="text-slate-600 font-medium">{label}</span>
      <div className="mt-1">{children}</div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </label>
  );
}
