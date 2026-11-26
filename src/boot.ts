import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { api } from '@/lib/api';
import { useSettings, setSettingsPersister, type Settings } from '@/store/settings';
import { useProfile, type Profile } from '@/store/profile';
import { useLibrary, gameById } from '@/store/library';
import { useProgress } from '@/store/progress';
import { useApp } from '@/store/app';
import { useRouter } from '@/store/router';
import { toast } from '@/store/ui';
import { queueMetadata } from '@/lib/media';
import { fmtDuration } from '@/lib/format';
import { currentLang, tt } from '@/i18n';
import { sound } from '@/lib/sound';
import { runAction } from '@/layout/effects';
import type { Detected } from '@/lib/types';

/** Imports newly detected platform games (folder candidates always need review). */
export async function autoScan() {
  const s = useSettings.getState().library;
  const report = await api.scanPlatforms(s.platforms, []);
  const auto: Detected[] = report.games.filter((g) => !g.needsReview);
  const res = await api.gamesImport(auto, s.platforms);
  await useLibrary.getState().reloadGames();
  queueMetadata(useLibrary.getState().games);
  if (res.added.length) toast({ kind: 'success', title: tt('library.scanDone', { n: res.added.length }) });
  useProgress.getState().evaluate();
}

export async function boot() {
  const [info, settings, profile] = await Promise.all([
    api.startupInfo(),
    api.kvGet<Partial<Settings> | null>('settings', null),
    api.kvGet<Partial<Profile> | null>('profile', null),
  ]);
  useSettings.getState().hydrate(settings);
  setSettingsPersister((s) => void api.kvSet('settings', s));
  useProfile.getState().hydrate(profile);
  if (!profile) void api.kvSet('profile', { ...useProfile.getState(), set: undefined, hydrate: undefined });
  await Promise.all([useLibrary.getState().load(), useProgress.getState().hydrate()]);
  useApp.getState().set({ version: info.version, dataDir: info.dataDir, portable: info.portable, booted: true });
  sound.preloadCustom();

  const st = useSettings.getState();
  if (st.onboarded && st.startPage !== 'home') useRouter.getState().replace(st.startPage);

  // Show the window after the first paint (no white flash), unless started minimized to tray.
  if (!info.minimized) {
    requestAnimationFrame(() =>
      setTimeout(() => {
        const w = getCurrentWindow();
        void w.show().then(() => w.setFocus());
      }, 30),
    );
  }

  // Live play tracking events from the Rust tracker
  void listen<{ gameId: string }>('tracker://started', (e) => {
    void useLibrary.getState().reloadActive();
    const g = gameById(e.payload.gameId);
    if (g) toast({ kind: 'info', title: tt('toast.sessionStarted', { game: g.name }) });
  });
  void listen<{ gameId: string; duration: number }>('tracker://stopped', async (e) => {
    const lib = useLibrary.getState();
    await Promise.all([lib.reloadActive(), lib.reloadSessions(), lib.reloadGames(), lib.reloadHistory()]);
    const g = gameById(e.payload.gameId);
    if (g && e.payload.duration >= 60) {
      sound.play('notify');
      toast({ kind: 'info', title: tt('toast.sessionEnded', { game: g.name, duration: fmtDuration(e.payload.duration, currentLang()) }) });
    }
    useProgress.getState().evaluate();
  });
  void listen('tray://random', () => runAction('roulette'));

  // Re-evaluate achievements when library data changes
  useLibrary.subscribe((s, prev) => {
    if (s.games !== prev.games || s.sessions !== prev.sessions || s.history !== prev.history || s.collections !== prev.collections) {
      useProgress.getState().evaluate();
    }
  });

  if (st.onboarded) {
    queueMetadata(useLibrary.getState().games);
    if (st.library.autoScan) setTimeout(() => void autoScan().catch(() => undefined), 1500);
  }
  useProgress.getState().evaluate();
}
