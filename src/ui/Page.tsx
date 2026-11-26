import type { ReactNode } from 'react';
import { cls } from '@/lib/format';

export function Page({ children, className = '', wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cls('mx-auto w-full px-6 pt-6 pb-10', wide ? 'max-w-[1800px]' : 'max-w-[1440px]', className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions, children }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="t-title truncate">{title}</h1>
          {subtitle && <p className="mt-0.5 text-fg-2">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
