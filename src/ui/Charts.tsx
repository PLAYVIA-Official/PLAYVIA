import { useState } from 'react';
import { cls } from '@/lib/format';

/** Вертикальные столбцы (активность по дням). Одна акцентная серия. */
export function BarChart({
  data,
  height = 180,
  format,
}: {
  data: { label: string; value: number; title?: string }[];
  height?: number;
  format: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = data.length > 16 ? Math.ceil(data.length / 8) : 1;
  return (
    <div>
      <div className="relative flex items-end gap-[3px]" style={{ height }}>
        {[0.25, 0.5, 0.75, 1].map((p) => (
          <div key={p} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${p * 100}%` }} />
        ))}
        {data.map((d, i) => (
          <div key={i} className="relative flex h-full min-w-0 flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <div
              className={cls('ease w-full rounded-t-[4px] transition-[height,background]', d.value === 0 ? 'bg-line' : hover === i ? 'bg-accent-2' : 'bg-accent')}
              style={{ height: d.value === 0 ? 2 : `${Math.max(2, (d.value / max) * 100)}%` }}
            />
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-[7px] border border-line bg-panel px-2.5 py-1.5 text-xs whitespace-nowrap shadow-[var(--shadow)]">
                <div className="text-fg-3">{d.title ?? d.label}</div>
                <div className="tabular font-semibold">{format(d.value)}</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px]">
        {data.map((d, i) => (
          <div key={i} className="t-small min-w-0 flex-1 truncate text-center text-fg-3">
            {i % every === 0 ? d.label : ''}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Горизонтальные полосы для рейтингов. */
export function HBars({ items, format }: { items: { key: string; label: React.ReactNode; value: number; extra?: string }[]; format: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((it) => (
        <div key={it.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{it.label}</span>
            <span className="tabular shrink-0 text-fg-2">
              {format(it.value)}
              {it.extra && <span className="ml-2 text-fg-3">{it.extra}</span>}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(it.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** 24 ячейки — часы суток, яркость = доля времени. */
export function HourStrip({ hours, format }: { hours: number[]; format: (v: number) => string }) {
  const max = Math.max(1, ...hours);
  return (
    <div>
      <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))' }}>
        {hours.map((v, h) => (
          <div
            key={h}
            title={`${String(h).padStart(2, '0')}:00 — ${format(v)}`}
            className="aspect-square rounded-[4px]"
            style={{ background: v === 0 ? 'var(--line)' : `color-mix(in oklab, var(--accent) ${20 + (v / max) * 80}%, var(--panel))` }}
          />
        ))}
      </div>
      <div className="t-small mt-1.5 flex justify-between text-fg-3">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
    </div>
  );
}
