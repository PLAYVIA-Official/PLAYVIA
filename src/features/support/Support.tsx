import { getCurrentWindow } from '@tauri-apps/api/window';
import { ExternalLink, Heart, MonitorDown } from 'lucide-react';
import { useT } from '@/i18n';
import { useUi } from '@/store/ui';
import { LINKS, useSettings } from '@/store/settings';
import { api } from '@/lib/api';
import { Modal } from '@/ui/Overlays';
import { Button } from '@/ui/Button';
import { Logo } from '@/layout/Logo';

/** Добровольная поддержка: только открытие ссылки DonationAlerts в браузере. */
export function DonateModal() {
  const open = useUi((s) => s.donateOpen);
  const setOpen = useUi((s) => s.setDonateOpen);
  const { t } = useT();
  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title={t('donate.title')}
      width={480}
      footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('common.close')}
          </Button>
          <Button
            variant="primary"
            icon={<Heart size={16} fill="currentColor" />}
            onClick={() => {
              void api.openExternal(LINKS.donate);
              setOpen(false);
            }}
          >
            {t('donate.button')}
          </Button>
        </>
      }
    >
      <div className="flex gap-4">
        <Logo size={64} />
        <p className="text-[15px] leading-relaxed text-fg-2">{t('donate.text')}</p>
      </div>
      <p className="t-small mt-4 flex items-center gap-1.5 text-fg-3">
        <ExternalLink size={12} />
        donationalerts.com/r/mostiplay
      </p>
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
