import { useEffect, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useT } from '@/i18n';
import { Logo } from './Logo';
import { useSettings } from '@/store/settings';
import { useUi } from '@/store/ui';

function WinButton({ label, onClick, children, close }: { label: string; onClick: () => void; children: React.ReactNode; close?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={
        'no-drag flex h-[var(--titlebar-h)] w-[46px] items-center justify-center text-fg-2 transition-colors duration-100 ' +
        (close ? 'hover:bg-[#c42b1c] hover:text-white active:bg-[#a52417]' : 'hover:bg-hover hover:text-fg active:bg-line')
      }
    >
      {children}
    </button>
  );
}

export function TitleBar() {
  const { t } = useT();
  const [max, setMax] = useState(false);
  useEffect(() => {
    const w = getCurrentWindow();
    void w.isMaximized().then(setMax);
    const un = w.onResized(() => void w.isMaximized().then(setMax));
    return () => void un.then((f) => f());
  }, []);
  const w = getCurrentWindow();
  return (
    <header
      data-tauri-drag-region
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        void w.toggleMaximize();
      }}
      className="drag relative z-50 flex h-[var(--titlebar-h)] shrink-0 items-center border-b border-line bg-sidebar select-none"
    >
      <div data-tauri-drag-region className="flex h-full items-center gap-2.5 pl-4">
        <Logo size={20} />
        <span data-tauri-drag-region className="text-[13px] font-semibold tracking-tight text-fg">
          {t('app.name')}
        </span>
      </div>
      <div data-tauri-drag-region className="h-full flex-1" />
      <div className="no-drag flex h-full">
        <WinButton label={t('titlebar.minimize')} onClick={() => void w.minimize()}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <path d="M0 5h10" stroke="currentColor" strokeWidth="1" />
          </svg>
        </WinButton>
        <WinButton label={max ? t('titlebar.restore') : t('titlebar.maximize')} onClick={() => void w.toggleMaximize()}>
          {max ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none" stroke="currentColor" strokeWidth="1">
              <path d="M2.5 2.5V.5h7v7h-2" />
              <rect x=".5" y="2.5" width="7" height="7" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none" stroke="currentColor" strokeWidth="1">
              <rect x=".5" y=".5" width="9" height="9" />
            </svg>
          )}
        </WinButton>
        <WinButton
          label={t('titlebar.close')}
          onClick={() => {
            const s = useSettings.getState();
            // При первом закрытии объясняем, что приложение продолжит работать в трее
            if (s.closeBehavior === 'tray' && !s.background.closeHintShown && s.onboarded) useUi.getState().setCloseHintOpen(true);
            else void w.close();
          }}
          close
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden stroke="currentColor" strokeWidth="1">
            <path d="M0 0l10 10M10 0L0 10" />
          </svg>
        </WinButton>
      </div>
    </header>
  );
}
