import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cls } from '@/lib/format';
import { sound } from '@/lib/sound';
import { Spinner } from './Feedback';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  silent?: boolean;
}

const V: Record<Variant, string> = {
  primary:
    'bg-accent text-accent-fg hover:brightness-110 active:brightness-95 shadow-[0_1px_0_rgb(255_255_255/0.12)_inset]',
  secondary: 'bg-hover text-fg hover:bg-[color-mix(in_oklab,var(--hover)_80%,var(--fg)_8%)] active:bg-line',
  ghost: 'bg-transparent text-fg-2 hover:bg-hover hover:text-fg active:bg-line',
  danger: 'bg-[color-mix(in_oklab,var(--danger)_14%,transparent)] text-danger hover:bg-[color-mix(in_oklab,var(--danger)_22%,transparent)]',
  outline: 'bg-transparent text-fg border border-line hover:bg-hover hover:border-fg-3',
};

const S: Record<Size, string> = {
  sm: 'h-8 px-3 gap-1.5 text-[13px]',
  md: 'h-10 px-4 gap-2 text-sm',
  lg: 'h-12 px-6 gap-2.5 text-[15px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, iconRight, loading, silent, className, children, onClick, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      onClick={(e) => {
        if (!silent) sound.play('click');
        onClick?.(e);
      }}
      className={cls(
        'ease inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-[8px] font-medium transition-[background,filter,color,border,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
        V[variant],
        S[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner size={size === 'lg' ? 18 : 16} /> : icon}
      {children}
      {iconRight}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'ghost' | 'secondary' | 'primary' | 'outline';
  active?: boolean;
  silent?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 'md', variant = 'ghost', active, silent, className, children, onClick, ...rest },
  ref,
) {
  const sz = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  return (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      onClick={(e) => {
        if (!silent) sound.play('click');
        onClick?.(e);
      }}
      className={cls(
        'ease inline-flex shrink-0 items-center justify-center rounded-[8px] transition-[background,color,transform] active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40',
        sz,
        variant === 'ghost' && (active ? 'bg-accent-soft text-accent-2' : 'text-fg-2 hover:bg-hover hover:text-fg'),
        variant === 'secondary' && 'bg-hover text-fg hover:brightness-125',
        variant === 'primary' && 'bg-accent text-accent-fg hover:brightness-110',
        variant === 'outline' && 'border border-line text-fg-2 hover:bg-hover hover:text-fg',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
