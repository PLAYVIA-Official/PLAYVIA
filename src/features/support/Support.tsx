import { getCurrentWindow } from '@tauri-apps/api/window';
import { ExternalLink, Heart, MonitorDown } from 'lucide-react';
import { useT } from '@/i18n';
import { useUi } from '@/store/ui';
import { LINKS, useSettings } from '@/store/settings';
import { api } from '@/lib/api';
import { Modal } from '@/ui/Overlays';
import { Button } from '@/ui/Button';
import { Logo } from '@/layout/Logo';

/** Добровольная поддержка: только открытие страницы DonationAlerts или DonatePay в браузере. */
const DONATE_OPTIONS = [
  { id: 'donationalerts', label: 'DonationAlerts', host: 'donationalerts.com', url: LINKS.donate },
  { id: 'donatepay', label: 'DonatePay', host: 'donatepay.eu', url: LINKS.donatepay },
] as const;

export function DonateModal() {
  const open = useUi((s) => s.donateOpen);
  const setOpen = useUi((s) => s.setDonateOpen);
  const { t } = useT();
  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={t('donate.title')}
      width={520}
      footer={
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="flex gap-4">
        <Logo size={64} />
        <p className="min-w-0 text-[15px] leading-relaxed text-fg-2">{t('donate.text')}</p>
      </div>
      <p className="t-small mb-2 mt-5 text-fg-3">{t('donate.choose')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {DONATE_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              void api.openExternal(o.url);
              setOpen(false);
            }}
            className="flex min-w-0 items-center gap-3 rounded-[12px] border border-line bg-panel px-4 py-3 text-left transition hover:border-accent hover:bg-hover"
          >
            <Heart size={18} className="shrink-0 text-accent" fill="currentColor" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{o.label}</span>
              <span className="t-small block truncate text-fg-3">{o.host}</span>
            </span>
            <ExternalLink size={14} className="shrink-0 text-fg-3" />
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** Объяснение при первом закрытии окна: приложение продолжит работать в трее. */
export function CloseHintModal() {
  const open = useUi((s) => s.closeHintOpen);
  const setOpen = useUi((s) => s.setCloseHintOpen);
  const set = useSettings((s) => s.set);
  const { t } = useT();
  const finish = async (keepBackground: boolean) => {
    set({ background: { closeHintShown: true }, closeBehavior: keepBackground ? 'tray' : 'exit' });
    setOpen(false);
    await new Promise((r) => setTimeout(r, 300)); // дать настройкам сохраниться
    void getCurrentWindow().close();
  };
  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={t('bg.hintTitle')}
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={() => void finish(false)}>
            {t('bg.hintExit')}
          </Button>
          <Button variant="primary" onClick={() => void finish(true)}>
            {t('bg.hintOk')}
          </Button>
        </>
      }
    >
      <div className="flex gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent-2">
          <MonitorDown size={24} />
        </div>
        <p className="text-fg-2">{t('bg.hintText')}</p>
      </div>
    </Modal>
  );
}
