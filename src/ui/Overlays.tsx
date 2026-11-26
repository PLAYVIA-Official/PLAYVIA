import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ChevronRight, Info, X, XCircle } from 'lucide-react';
import { useUi, type CtxItem } from '@/store/ui';
import { useT } from '@/i18n';
import { cls } from '@/lib/format';
import { Button, IconButton } from './Button';
import { AchIcon } from './icons';

const dur = () => 0.18 * Number(getComputedStyle(document.documentElement).getPropertyValue('--motion') || 1);

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  width = 520,
  closeOnBackdrop = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  closeOnBackdrop?: boolean;
}) {
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center p-6"
          style={{ top: 'var(--titlebar-h)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: dur() }}
        >
          <div className="absolute inset-0 bg-[var(--overlay)]" onMouseDown={() => closeOnBackdrop && onClose()} />
          <motion.div
            role="dialog"
            aria-modal
            className="relative flex max-h-full w-full flex-col overflow-hidden rounded-[14px] border border-line bg-panel shadow-[var(--shadow)]"
            style={{ maxWidth: width }}
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 4 }}
            transition={{ duration: dur() * 1.2, ease: [0.2, 0, 0, 1] }}
          >
            {title !== undefined && (
              <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-3">
                <h3 className="t-h min-w-0 truncate">{title}</h3>
                <IconButton label={t('common.close')} size="sm" onClick={onClose}>
                  <X size={18} />
                </IconButton>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto px-6 pb-5">{children}</div>
            {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-[color-mix(in_oklab,var(--panel)_70%,var(--bg))] px-6 py-4">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function ConfirmHost() {
  const c = useUi((s) => s.confirm);
  const close = useUi((s) => s.closeConfirm);
  const { t } = useT();
  return (
    <Modal
      open={!!c}
      onClose={() => close(false)}
      title={c?.title ?? ''}
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant={c?.danger ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
            {c?.confirm ?? t('common.confirm')}
          </Button>
        </>
      }
    >
      {c?.text && <p className="text-fg-2">{c.text}</p>}
    </Modal>
  );
}

export function PromptHost() {
  const p = useUi((s) => s.prompt);
  const close = useUi((s) => s.closePrompt);
  const { t } = useT();
  const [v, setV] = useState('');
  useEffect(() => setV(p?.value ?? ''), [p]);
  const submit = () => v.trim() && close(v.trim());
  return (
    <Modal
      open={!!p}
      onClose={() => close(null)}
      title={p?.title ?? ''}
      width={420}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" disabled={!v.trim()} onClick={submit}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <input
        autoFocus
        value={v}
        placeholder={p?.placeholder}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        className="h-10 w-full rounded-[8px] border border-line bg-bg px-3 text-sm outline-none focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-soft)]"
      />
    </Modal>
  );
}

function CtxMenuList({ items, onDone, x, y }: { items: CtxItem[]; onDone: () => void; x: number; y: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState({ x, y });
  const [sub, setSub] = useState<{ i: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    setP({
      x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)),
      y: Math.max(48, Math.min(y, window.innerHeight - r.height - 8)),
    });
  }, [x, y]);
  return (
    <motion.div
      ref={ref}
      className="glass fixed z-[101] min-w-[220px] rounded-[10px] border border-line bg-[color-mix(in_oklab,var(--panel)_94%,transparent)] p-1 shadow-[var(--shadow)]"
      style={{ left: p.x, top: p.y }}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: dur() * 0.8 }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((it, i) =>
        it.separator ? (
          <div key={i} className="my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            disabled={it.disabled}
            onMouseEnter={(e) => {
              if (it.submenu) {
                const r = e.currentTarget.getBoundingClientRect();
                setSub({ i, x: r.right + 2, y: r.top - 4 });
              } else setSub(null);
            }}
            onClick={() => {
              if (it.submenu) return;
              it.run?.();
              onDone();
            }}
            className={cls(
              'flex h-9 w-full items-center gap-2.5 rounded-[6px] px-2.5 text-left text-[13px] hover:bg-hover disabled:pointer-events-none disabled:opacity-40',
              it.danger ? 'text-danger' : 'text-fg',
              sub?.i === i && 'bg-hover',
            )}
          >
            <span className="flex w-4 justify-center text-fg-2">{it.icon}</span>
            <span className="flex-1 truncate">{it.label}</span>
            {it.submenu && <ChevronRight size={14} className="text-fg-3" />}
          </button>
        ),
      )}
      {sub && items[sub.i]?.submenu && <CtxMenuList items={items[sub.i].submenu!} onDone={onDone} x={sub.x} y={sub.y} />}
    </motion.div>
  );
}

export function ContextMenuHost() {
  const ctx = useUi((s) => s.ctx);
  const close = useUi((s) => s.closeCtx);
  useEffect(() => {
    if (!ctx) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', h);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('keydown', h);
      window.removeEventListener('blur', close);
    };
  }, [ctx, close]);
  if (!ctx) return null;
  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[100]"
        onMouseDown={close}
        onContextMenu={(e) => {
          e.preventDefault();
          close();
        }}
      />
      <CtxMenuList items={ctx.items} onDone={close} x={ctx.x} y={ctx.y} />
    </>,
    document.body,
  );
}

export function ToastHost() {
  const toasts = useUi((s) => s.toasts);
  const dismiss = useUi((s) => s.dismiss);
  return createPortal(
    <div className="pointer-events-none fixed right-5 bottom-5 z-[120] flex w-[360px] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: dur() * 1.3, ease: [0.2, 0, 0, 1] }}
            className={cls(
              'glass pointer-events-auto flex items-start gap-3 rounded-[12px] border bg-[color-mix(in_oklab,var(--panel)_94%,transparent)] p-3.5 shadow-[var(--shadow)]',
              t.kind === 'achievement' ? 'border-[var(--accent-line)]' : 'border-line',
            )}
          >
            <div
              className={cls(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px]',
                t.kind === 'achievement' && 'bg-accent text-accent-fg',
                t.kind === 'success' && 'bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-success',
                t.kind === 'error' && 'bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] text-danger',
                t.kind === 'info' && 'bg-hover text-fg-2',
              )}
            >
              {t.kind === 'achievement' ? (
                <AchIcon name={typeof t.icon === 'string' ? t.icon : 'Trophy'} size={19} />
              ) : t.kind === 'success' ? (
                <CheckCircle2 size={19} />
              ) : t.kind === 'error' ? (
                <XCircle size={19} />
              ) : (
                <Info size={19} />
              )}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className={cls('text-[13px] font-semibold', t.kind === 'achievement' && 't-label !text-accent-2')}>{t.title}</div>
              {t.text && <div className={cls('text-fg-2', t.kind === 'achievement' && 'text-[15px] font-semibold !text-fg')}>{t.text}</div>}
              {t.action && (
                <button
                  className="mt-1.5 text-[13px] font-medium text-accent-2 hover:underline"
                  onClick={() => {
                    t.action!.run();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button className="text-fg-3 hover:text-fg" onClick={() => dismiss(t.id)} aria-label="close">
              <X size={15} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export function Tooltip({ text, children, side = 'top' }: { text: ReactNode; children: ReactNode; side?: 'top' | 'right' | 'bottom' }) {
  const [show, setShow] = useState<DOMRect | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  return (
    <span
      className="inline-flex"
      onMouseEnter={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        timer.current = setTimeout(() => setShow(r), 350);
      }}
      onMouseLeave={() => {
        clearTimeout(timer.current);
        setShow(null);
      }}
    >
      {children}
      {show &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[130] max-w-[260px] rounded-[7px] border border-line bg-panel px-2.5 py-1.5 text-xs text-fg shadow-[var(--shadow)]"
            style={
              side === 'right'
                ? { left: show.right + 8, top: show.top + show.height / 2, transform: 'translateY(-50%)' }
                : side === 'bottom'
                  ? { left: show.left + show.width / 2, top: show.bottom + 8, transform: 'translateX(-50%)' }
                  : { left: show.left + show.width / 2, top: show.top - 8, transform: 'translate(-50%, -100%)' }
            }
          >
            {text}
          </div>,
          document.body,
        )}
    </span>
  );
}
