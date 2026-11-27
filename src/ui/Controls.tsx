import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { cls } from '@/lib/format';
import { sound } from '@/lib/sound';

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        sound.play('toggle');
        onChange(!checked);
      }}
      className={cls(
        'ease relative h-6 w-10 shrink-0 rounded-full transition-colors disabled:opacity-40',
        checked ? 'bg-accent' : 'bg-line hover:bg-fg-3',
      )}
    >
      <span
        className={cls(
          'ease absolute top-1 left-1 h-4 w-4 rounded-full bg-white shadow transition-transform',
          checked && 'translate-x-4',
        )}
      />
    </button>
  );
}

export function Checkbox({ checked, onChange, label, disabled, hint }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean; hint?: ReactNode }) {
  return (
    <label className={cls('group flex cursor-pointer items-start gap-3 select-none', disabled && 'pointer-events-none opacity-45')}>
      <button
        role="checkbox"
        aria-checked={checked}
        onClick={(e) => {
          e.preventDefault();
          sound.play('toggle');
          onChange(!checked);
        }}
        className={cls(
          'ease mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors',
          checked ? 'border-accent bg-accent text-accent-fg' : 'border-fg-3 group-hover:border-fg-2',
        )}
      >
        {checked && <Check size={13} strokeWidth={3} />}
      </button>
      {(label || hint) && (
        <span className="min-w-0" onClick={() => onChange(!checked)}>
          {label && <span className="block leading-5">{label}</span>}
          {hint && <span className="t-small block text-fg-3">{hint}</span>}
        </span>
      )}
    </label>
  );
}

export function Radio({ checked, onChange, label, hint }: { checked: boolean; onChange: () => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button
      role="radio"
      aria-checked={checked}
      onClick={() => {
        sound.play('toggle');
        onChange();
      }}
      className={cls(
        'ease flex w-full items-center gap-3 rounded-[8px] border px-3 py-2.5 text-left transition-colors',
        checked ? 'border-accent-line bg-accent-soft' : 'border-line hover:bg-hover',
      )}
      style={checked ? { borderColor: 'var(--accent-line)' } : undefined}
    >
      <span className={cls('flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2', checked ? 'border-accent' : 'border-fg-3')}>
        {checked && <span className="h-2 w-2 rounded-full bg-accent" />}
      </span>
      <span className="min-w-0">
        <span className="block">{label}</span>
        {hint && <span className="t-small block text-fg-3">{hint}</span>}
      </span>
    </button>
  );
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex w-full items-center gap-3">
      <input
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {format && <span className="tabular w-14 shrink-0 text-right text-fg-2">{format(value)}</span>}
    </div>
  );
}

export function Input({ className = '', icon, onClear, ...rest }: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode; onClear?: () => void }) {
  return (
    <div className={cls('relative flex items-center', className)}>
      {icon && <span className="pointer-events-none absolute left-3 text-fg-3">{icon}</span>}
      <input
        {...rest}
        className={cls(
          'ease h-10 w-full rounded-[8px] border border-line bg-bg px-3 text-sm text-fg placeholder:text-fg-3 transition-[border,box-shadow] outline-none hover:border-fg-3 focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)] disabled:opacity-50',
          icon && 'pl-9',
          onClear && rest.value && 'pr-8',
        )}
      />
      {onClear && rest.value ? (
        <button aria-label="clear" onClick={onClear} className="absolute right-2 rounded p-1 text-fg-3 hover:text-fg">
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function SearchInput(props: InputHTMLAttributes<HTMLInputElement> & { onClear?: () => void }) {
  return <Input icon={<Search size={16} />} {...props} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cls(
        'ease min-h-24 w-full resize-y rounded-[8px] border border-line bg-bg px-3 py-2 text-sm text-fg placeholder:text-fg-3 outline-none transition-[border,box-shadow] hover:border-fg-3 focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)]',
        props.className,
      )}
    />
  );
}

export function Field({ label, hint, children, className = '' }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cls('block', className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-fg-2">{label}</span>
      {children}
      {hint && <span className="t-small mt-1 block text-fg-3">{hint}</span>}
    </label>
  );
}

export interface Option<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

/** Custom dropdown rendered in a portal so it is never clipped by scroll containers. */
export function Select<T extends string>({
  value,
  options,
  onChange,
  className = '',
  placeholder,
  multiple,
  values,
  onMulti,
  width,
}: {
  value?: T;
  options: Option<T>[];
  onChange?: (v: T) => void;
  className?: string;
  placeholder?: ReactNode;
  multiple?: boolean;
  values?: T[];
  onMulti?: (v: T[]) => void;
  width?: number;
}) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, w: 0, up: false });

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('resize', close);
    document.getElementById('page-scroll')?.addEventListener('scroll', close, { passive: true });
    return () => {
      window.removeEventListener('resize', close);
      document.getElementById('page-scroll')?.removeEventListener('scroll', close);
    };
  }, [open]);

  const toggle = () => {
    const r = btn.current!.getBoundingClientRect();
    const up = r.bottom + 300 > window.innerHeight;
    setPos({ x: r.left, y: up ? r.top : r.bottom, w: Math.max(r.width, width ?? 0), up });
    setOpen((o) => !o);
  };

  const sel = multiple ? options.filter((o) => values?.includes(o.value)) : options.filter((o) => o.value === value);
  const label = sel.length === 0 ? placeholder : multiple && sel.length > 1 ? `${sel[0].label as string} +${sel.length - 1}` : sel[0].label;

  return (
    <>
      <button
        ref={btn}
        onClick={toggle}
        className={cls(
          'ease flex h-10 min-w-0 items-center gap-2 rounded-[8px] border border-line bg-bg px-3 text-left text-sm transition-colors hover:border-fg-3',
          open && 'border-accent',
          className,
        )}
      >
        {!multiple && sel[0]?.icon}
        <span className={cls('min-w-0 flex-1 truncate', sel.length === 0 && 'text-fg-3')}>{label}</span>
        <ChevronDown size={16} className={cls('ease shrink-0 text-fg-3 transition-transform', open && 'rotate-180')} />
      </button>
      {open &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[90]" onMouseDown={() => setOpen(false)} />
            <div
              className="glass fixed z-[91] max-h-[300px] overflow-auto rounded-[10px] border border-line bg-[color-mix(in_oklab,var(--panel)_92%,transparent)] p-1 shadow-[var(--shadow)]"
              style={{ left: pos.x, top: pos.up ? undefined : pos.y + 4, bottom: pos.up ? window.innerHeight - pos.y + 4 : undefined, width: pos.w }}
            >
              {options.map((o) => {
                const active = multiple ? values?.includes(o.value) : o.value === value;
                return (
                  <button
                    key={o.value}
                    onClick={() => {
                      sound.play('click');
                      if (multiple) {
                        const cur = values ?? [];
                        onMulti?.(active ? cur.filter((x) => x !== o.value) : [...cur, o.value]);
                      } else {
                        onChange?.(o.value);
                        setOpen(false);
                      }
                    }}
                    className={cls(
                      'flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-sm hover:bg-hover',
                      active && 'text-accent-2',
                    )}
                  >
                    {o.icon}
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    {active && <Check size={15} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}

export function Segmented<T extends string>({ value, options, onChange, size = 'md' }: { value: T; options: Option<T>[]; onChange: (v: T) => void; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-[10px] border border-line bg-bg p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => {
            sound.play('click');
            onChange(o.value);
          }}
          className={cls(
            'ease inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] font-medium transition-colors',
            size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
            value === o.value ? 'bg-hover text-fg shadow-sm' : 'text-fg-2 hover:text-fg',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => {
            sound.play('click');
            onChange(o.value);
          }}
          className={cls(
            'ease relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-sm font-medium transition-colors',
            value === o.value ? 'text-fg' : 'text-fg-2 hover:text-fg',
          )}
        >
          {o.icon}
          {o.label}
          {value === o.value && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, icon }: { active?: boolean; onClick?: () => void; children: ReactNode; icon?: ReactNode }) {
  return (
    <button
      onClick={() => {
        sound.play('toggle');
        onClick?.();
      }}
      className={cls(
        'ease inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors',
        active ? 'border-transparent bg-accent-soft text-accent-2' : 'border-line text-fg-2 hover:bg-hover hover:text-fg',
      )}
    >
      {icon}
      {children}
    </button>
  );
}
