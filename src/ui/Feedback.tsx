import type { ReactNode } from 'react';
import { cls } from '@/lib/format';

export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cls('animate-spin-slow', className)} aria-hidden>
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21.5 12a9.5 9.5 0 0 0-9.5-9.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Progress({ value, max = 1, className = '', tone = 'accent' }: { value: number; max?: number; className?: string; tone?: 'accent' | 'success' }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className={cls('h-1.5 w-full overflow-hidden rounded-full bg-line', className)} role="progressbar" aria-valuenow={pct}>
      <div
        className={cls('ease h-full rounded-full transition-[width]', tone === 'accent' ? 'bg-accent' : 'bg-success')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Badge({ children, tone = 'neutral', className = '' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'; className?: string }) {
  const t = {
    neutral: 'bg-hover text-fg-2',
    accent: 'bg-accent-soft text-accent-2',
    success: 'bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-success',
    warning: 'bg-[color-mix(in_oklab,var(--warning)_15%,transparent)] text-warning',
    danger: 'bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] text-danger',
  }[tone];
  return <span className={cls('inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-xs font-medium', t, className)}>{children}</span>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-[6px] border border-line bg-hover px-1.5 font-sans text-[11px] font-medium text-fg-2">{children}</kbd>;
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-[14px] bg-hover text-fg-2">{icon}</div>
      <div className="t-h mb-1">{title}</div>
      {text && <p className="max-w-md text-fg-2">{text}</p>}
      {action && <div className="mt-5 flex gap-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cls('skeleton rounded-[8px]', className)} />;
}

export function Card({ children, className = '', ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cls('rounded-[12px] border border-line bg-panel', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action, hint }: { children: ReactNode; action?: ReactNode; hint?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="t-h truncate">{children}</h2>
        {hint && <p className="t-small text-fg-3">{hint}</p>}
      </div>
      {action}
    </div>
  );
}
