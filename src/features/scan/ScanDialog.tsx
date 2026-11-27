import { useEffect, useState } from 'react';
import { useUi, toast } from '@/store/ui';
import { useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { useT } from '@/i18n';
import { api } from '@/lib/api';
import { queueMetadata } from '@/lib/media';
import type { Detected } from '@/lib/types';
import { Modal } from '@/ui/Overlays';
import { Button } from '@/ui/Button';
import { ReviewList, ScanRows, newOnly, useScan } from './scan';
import { useProgress } from '@/store/progress';

export function ScanDialog() {
  const open = useUi((s) => s.scanOpen);
  const setOpen = useUi((s) => s.setScanOpen);
  const { t } = useT();
  const { rows, run, running } = useScan();
  const [found, setFound] = useState<Detected[] | null>(null);
  const [all, setAll] = useState<Detected[]>([]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFound(null);
    const lib = useSettings.getState().library;
    void run(lib.platforms, lib.folders).then((games) => {
      // Купленные неустановленные игры добавляются молча — в списке на проверку только найденные на диске
      const fresh = newOnly(games.filter((g) => !g.ownedOnly));
      setAll(games);
      setFound(fresh);
      setSel(new Set(fresh.map((g) => g.id)));
    });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const doImport = async () => {
    setImporting(true);
    const lib = useSettings.getState().library;
    // Known games get their install state refreshed; new ones only if selected.
    const freshIds = new Set((found ?? []).map((g) => g.id));
    const known = all.filter((g) => !freshIds.has(g.id));
    const chosen = (found ?? []).filter((g) => sel.has(g.id));
    await api.gamesImport(known, lib.platforms, false);
    const res = await api.gamesImport(chosen, [], true);
    await useLibrary.getState().reloadGames();
    await useLibrary.getState().reloadHistory();
    queueMetadata(useLibrary.getState().games);
    useProgress.getState().evaluate();
    setImporting(false);
    setOpen(false);
    toast({ kind: 'success', title: res.added.length ? t('library.scanDone', { n: res.added.length }) : t('library.scanNothing') });
  };

  return (
    <Modal
      open={open}
      onClose={() => !running && setOpen(false)}
      width={640}
      title={running ? t('library.scanning') : found ? t('onboarding.reviewTitle', { n: found.length }) : t('library.scan')}
      footer={
        <>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={running}>
            {t('common.close')}
          </Button>
          <Button variant="primary" disabled={running || !found || sel.size === 0} loading={importing} onClick={doImport}>
            {t('common.add')} {sel.size > 0 ? `(${sel.size})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ScanRows rows={rows} />
        {found && found.length > 0 && (
          <>
            <p className="text-fg-2">{t('onboarding.reviewText')}</p>
            <ReviewList games={found} selected={sel} setSelected={setSel} />
          </>
        )}
        {found && found.length === 0 && <p className="text-fg-2">{t('library.scanNothing')}</p>}
      </div>
    </Modal>
  );
}
