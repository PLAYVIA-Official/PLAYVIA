import { useEffect, useState } from 'react';
import { ExternalLink, FolderSearch } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings, ALL_PLATFORMS } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { toast, useUi } from '@/store/ui';
import { api, errText } from '@/lib/api';
import type { PlatformInfo } from '@/lib/types';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Badge, Card } from '@/ui/Feedback';
import { Toggle } from '@/ui/Controls';
import { PlatformIcon } from '@/ui/icons';

export default function PlatformsPage() {
  const { t } = useT();
  const enabled = useSettings((s) => s.library.platforms);
  const set = useSettings((s) => s.set);
  const games = useLibrary((s) => s.games);
  const [info, setInfo] = useState<PlatformInfo[]>([]);
  useEffect(() => void api.platformsInfo().then(setInfo), []);

  return (
    <Page>
      <PageHeader
        title={t('nav.platforms')}
        subtitle={t('onboarding.platformsText')}
        actions={
          <Button variant="primary" icon={<FolderSearch size={16} />} onClick={() => useUi.getState().setScanOpen(true)}>
            {t('library.scan')}
          </Button>
        }
      />
      <Card className="divide-y divide-line">
        {ALL_PLATFORMS.map((p) => {
          const i = info.find((x) => x.id === p);
          const count = games.filter((g) => g.platform === p).length;
          return (
            <div key={p} className="flex items-center gap-4 px-5 py-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-hover text-fg">
                <PlatformIcon id={p} size={22} color />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{t(`platform.${p}`)}</span>
                  {i && <Badge tone={i.launcherFound ? 'success' : 'neutral'}>{i.launcherFound ? t('onboarding.detected') : t('onboarding.notDetected')}</Badge>}
                  {count > 0 && <Badge tone="accent">{t('common.games', { n: count })}</Badge>}
                </div>
                <div className="t-small mt-0.5 text-fg-3">{t(`platformNote.${p}`)}</div>
              </div>
              {i?.launcherFound && (
                <Button variant="ghost" size="sm" icon={<ExternalLink size={15} />} onClick={() => api.openLauncher(p).catch((e) => toast({ kind: 'error', title: errText(e) }))}>
                  {t('common.open')}
                </Button>
              )}
              <Toggle
                label={t(`platform.${p}`)}
                checked={enabled.includes(p)}
                onChange={(v) => set({ library: { platforms: v ? [...enabled, p] : enabled.filter((x) => x !== p) } })}
              />
            </div>
          );
        })}
        <div className="flex items-center gap-4 px-5 py-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-hover">
            <PlatformIcon id="manual" size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{t('platform.manual')}</div>
            <div className="t-small mt-0.5 text-fg-3">{t('platformNote.manual')}</div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => useUi.getState().openEditor(null)}>
            {t('library.add')}
          </Button>
        </div>
      </Card>
    </Page>
  );
}
