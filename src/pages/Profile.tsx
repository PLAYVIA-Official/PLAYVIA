import { useMemo } from 'react';
import { open } from '@tauri-apps/plugin-dialog';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useT } from '@/i18n';
import { useProfile } from '@/store/profile';
import { useLibrary } from '@/store/library';
import { useProgress, levelOf, xpOf } from '@/store/progress';
import { go } from '@/store/router';
import { toast } from '@/store/ui';
import { api, errText, fileSrc } from '@/lib/api';
import { Page } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, SectionTitle } from '@/ui/Feedback';
import { Field, Input, Toggle } from '@/ui/Controls';
import { GameRow } from '@/ui/GameRow';
import { AchIcon } from '@/ui/icons';
import { Avatar } from '@/layout/Sidebar';
import { ACHIEVEMENTS } from '@/features/achievements/defs';
import { fmtDate, fmtHours } from '@/lib/format';
import { totalIn } from '@/lib/stats';

export default function ProfilePage() {
  const { t, l, lang } = useT();
  const p = useProfile();
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const unlocked = useProgress((s) => s.unlocked);
  const xp = useProgress((s) => xpOf(s.challenges));
  const favorites = useMemo(() => games.filter((g) => g.favorite), [games]);
  const banner = fileSrc(p.bannerPath);
  const total = totalIn(sessions, { from: 0, to: Number.MAX_SAFE_INTEGER });

  const pick = async (key: 'avatarPath' | 'bannerPath') => {
    const f = await open({ filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (typeof f !== 'string') return;
    try {
      p.set({ [key]: await api.importFile(f, 'image') });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    }
  };

  const recentAch = Object.entries(unlocked)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id]) => ACHIEVEMENTS.find((a) => a.id === id))
    .filter(Boolean);

  return (
    <div>
      <div className="relative h-[220px] overflow-hidden border-b border-line bg-panel">
        {banner ? (
          <img src={banner} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full" style={{ background: 'linear-gradient(120deg, color-mix(in oklab, var(--accent) 35%, var(--panel)), var(--panel))' }} />
        )}
        <div className="absolute right-6 bottom-4 flex gap-2">
          <Button size="sm" icon={<ImagePlus size={15} />} onClick={() => pick('bannerPath')} className="!bg-black/40 !text-white backdrop-blur-md">
            {t('profile.banner')}
          </Button>
          {banner && (
            <Button size="sm" icon={<Trash2 size={15} />} onClick={() => p.set({ bannerPath: null })} className="!bg-black/40 !text-white backdrop-blur-md">
              {t('profile.removeImage')}
            </Button>
          )}
        </div>
      </div>
      <Page className="!pt-0">
        <div className="-mt-12 mb-8 flex items-end gap-5">
          <button onClick={() => pick('avatarPath')} className="group relative rounded-full ring-4 ring-bg" aria-label={t('profile.avatar')}>
            <Avatar size={104} />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
              <ImagePlus size={22} className="text-white" />
            </span>
          </button>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="t-title truncate">{p.name || t('profile.defaultName')}</h1>
            <div className="text-fg-2">
              {t('profile.level', { n: levelOf(xp) })} · {t('profile.memberSince', { date: fmtDate(p.createdAt, lang) })}
            </div>
          </div>
          {p.avatarPath && (
            <Button variant="ghost" size="sm" onClick={() => p.set({ avatarPath: null })}>
              {t('profile.removeImage')}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <div className="mb-8 grid grid-cols-3 gap-3">
              {[
                [t('stats.total'), fmtHours(total, lang)],
                [t('stats.games'), String(games.length)],
                [t('achievements.title'), `${Object.keys(unlocked).length} / ${ACHIEVEMENTS.length}`],
              ].map(([k, v]) => (
                <Card key={k} className="p-4">
                  <div className="t-small text-fg-3">{k}</div>
                  <div className="tabular mt-1 text-[22px] font-semibold">{v}</div>
                </Card>
              ))}
            </div>
            <GameRow title={t('profile.favorites')} games={favorites} />
            <SectionTitle action={<Button size="sm" variant="ghost" onClick={() => go('achievements')}>{t('common.seeAll')}</Button>}>{t('profile.achievements')}</SectionTitle>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {recentAch.map((a) => (
                <Card key={a!.id} className="flex items-center gap-3 p-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-accent-soft text-accent-2">
                    <AchIcon name={a!.icon} size={19} />
                  </div>
                  <span className="min-w-0 truncate font-medium">{l(a!.name)}</span>
                </Card>
              ))}
              {recentAch.length === 0 && <p className="col-span-3 text-fg-3">{t('home.noAchievements')}</p>}
            </div>
          </div>
          <div className="space-y-4">
            <Card className="p-5">
              <Field label={t('profile.name')}>
                <Input value={p.name} maxLength={32} onChange={(e) => p.set({ name: e.target.value })} placeholder={t('profile.namePlaceholder')} />
              </Field>
              <p className="t-small mt-3 text-fg-3">{t('profile.local')}</p>
            </Card>
            <Card className="space-y-4 p-5">
              <div className="t-h">{t('profile.privacy')}</div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div>{t('profile.shareLibrary')}</div>
                  <div className="t-small text-fg-3">{t('profile.shareLibraryHint')}</div>
                </div>
                <Toggle checked={p.shareLibrary} onChange={(v) => p.set({ shareLibrary: v })} />
              </div>
              <div className="flex items-start justify-between gap-4">
                <div>{t('profile.shareActivity')}</div>
                <Toggle checked={p.shareActivity} onChange={(v) => p.set({ shareActivity: v })} />
              </div>
            </Card>
          </div>
        </div>
      </Page>
    </div>
  );
}
