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
import { updateTray } from '@/layout/effects';
import { useWishlist } from '@/store/wishlist';
import { backgroundTick, syncAll, useSync } from '@/lib/sync';
import type { Detected } from '@/lib/types';

/** Imports newly detected platform games (folder candidates always need review). */
export async function autoScan() {
  const s = useSettings.getState().library;
  const report = await api.scanPlatforms(s.platforms, []);
  const auto: Detected[] = report.games.filter((g) => !g.needsReview);
  const res = await api.gamesImport(auto, s.platforms);
  await useLibrary.getState().reloadGames();
  queueMetadata(useLibrary.getState().games);
  if (res.added.length && useSettings.getState().notify.newGames) toast({ kind: 'success', title: tt('library.scanDone', { n: res.added.length }) });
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
  await Promise.all([useLibrary.getState().load(), useProgress.getState().hydrate(), useWishlist.getState().hydrate(), useSync.getState().hydrate()]);
  // Отслеживание сессий можно отключить в настройках «Фоновая работа»
  const tracking = useSettings.getState().background.trackSessions;
  await api.setTracking(tracking).catch(() => undefined);
  useApp.getState().set({ trackingPaused: !tracking });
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
    if (g && useSettings.getState().notify.sessions) toast({ kind: 'info', title: tt('toast.sessionStarted', { game: g.name }) });
  });
  void listen<{ gameId: string; duration: number }>('tracker://stopped', async (e) => {
    const lib = useLibrary.getState();
    await Promise.all([lib.reloadActive(), lib.reloadSessions(), lib.reloadGames(), lib.reloadHistory()]);
    const g = gameById(e.payload.gameId);
    if (g && e.payload.duration >= 60 && useSettings.getState().notify.sessions) {
      sound.play('notify');
      toast({ kind: 'info', title: tt('toast.sessionEnded', { game: g.name, duration: fmtDuration(e.payload.duration, currentLang()) }) });
    }
    useProgress.getState().evaluate();
  });
  void listen('tray://random', () => {
    useRouter.getState().go('roulette');
    useApp.getState().requestSpin();
  });
  void listen('tray://rescan', () => void autoScan().catch(() => undefined));
  void listen('tray://sync', () => void syncAll());
  void listen('tray://settings', () => useRouter.getState().go('settings', { section: 'background' }));
  void listen<boolean>('tracker://paused', (e) => {
    useApp.getState().set({ trackingPaused: e.payload });
    useSettings.getState().set({ background: { trackSessions: !e.payload } });
    updateTray();
  });
  // Фоновая синхронизация по расписанию (работает и когда окно скрыто в трее)
  setInterval(backgroundTick, 60_000);
  setTimeout(backgroundTick, 20_000);

  // Re-evaluate achievements when library data changes
  useLibrary.subscribe((s, prev) => {
    if (s.games !== prev.games || s.sessions !== prev.sessions || s.history !== prev.history || s.collections !== prev.collections) {
      useProgress.getState().evaluate();
    }
  });

  if (st.onboarded) {
    queueMetadata(useLibrary.getState().games);
    // 1.1.1: появился встроенный каталог RAWG — повторно ищем оформление для игр не из Steam
    // (Roblox, Epic, GOG, Battle.net…), у которых раньше не нашлось картинок.
    if (!(await api.kvGet<boolean>('metaRetry:1.1.1', false))) {
      const noArt = useLibrary.getState().games.filter((g) => g.metaStatus === 'notfound' || (g.metaStatus === 'ok' && !g.coverUrl && !g.heroUrl));
      if (noArt.length) queueMetadata(noArt, true);
      await api.kvSet('metaRetry:1.1.1', true);
    }
    if (st.library.autoScan) setTimeout(() => void autoScan().catch(() => undefined), 1500);
  }
  useProgress.getState().evaluate();
}
