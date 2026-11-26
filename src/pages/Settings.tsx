import { useEffect, useState, type ReactNode } from 'react';
import { open, save } from '@tauri-apps/plugin-dialog';
import { enable as enableAutostart, disable as disableAutostart, isEnabled as autostartEnabled } from '@tauri-apps/plugin-autostart';
import { relaunch } from '@tauri-apps/plugin-process';
import {
  Check,
  Database,
  FolderOpen,
  FolderPlus,
  Gamepad2,
  Globe,
  Info,
  Keyboard,
  Library,
  Palette,
  Dices,
  RotateCcw,
  Settings2,
  Trash2,
  Volume2,
  Play,
  type LucideIcon,
} from 'lucide-react';
import { useT, type TKey } from '@/i18n';
import { useSettings, ACCENTS, DEFAULT_HOTKEYS, ALL_PLATFORMS, type HotkeyAction, type RouteName, type ThemeSetting } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { useApp } from '@/store/app';
import { go, useRouter } from '@/store/router';
import { ask, toast } from '@/store/ui';
import { api, errText } from '@/lib/api';
import { queueMetadata } from '@/lib/media';
import { sound } from '@/lib/sound';
import { cls, fmtBytes } from '@/lib/format';
import { comboFromEvent } from '@/layout/effects';
import { Logo } from '@/layout/Logo';
import { Button, IconButton } from '@/ui/Button';
import { Card, Kbd } from '@/ui/Feedback';
import { Input, Radio, Segmented, Select, Slider, Toggle } from '@/ui/Controls';
import type { Collection, Game } from '@/lib/types';

type Section = 'general' | 'appearance' | 'language' | 'sound' | 'roulette' | 'library' | 'controls' | 'data' | 'about';
const SECTIONS: { id: Section; icon: LucideIcon }[] = [
  { id: 'general', icon: Settings2 },
  { id: 'appearance', icon: Palette },
  { id: 'language', icon: Globe },
  { id: 'sound', icon: Volume2 },
  { id: 'roulette', icon: Dices },
  { id: 'library', icon: Library },
  { id: 'controls', icon: Keyboard },
  { id: 'data', icon: Database },
  { id: 'about', icon: Info },
];

function Row({ label, hint, children, column }: { label: ReactNode; hint?: ReactNode; children: ReactNode; column?: boolean }) {
  return (
    <div className={cls('flex gap-6 px-5 py-4', column ? 'flex-col items-stretch gap-3' : 'items-center justify-between')}>
      <div className="min-w-0">
        <div className="font-medium">{label}</div>
        {hint && <div className="t-small mt-0.5 text-fg-3">{hint}</div>}
      </div>
      <div className={cls(column ? '' : 'shrink-0')}>{children}</div>
    </div>
  );
}

function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <div className="t-label mb-2 px-1">{title}</div>}
      <Card className="divide-y divide-line">{children}</Card>
    </section>
  );
}

function HotkeyRecorder({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useT();
  const [rec, setRec] = useState(false);
  useEffect(() => {
    if (!rec) return;
    const w = window as unknown as { __recordingHotkey?: boolean };
    w.__recordingHotkey = true;
    const h = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') return setRec(false);
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
      onChange(comboFromEvent(e));
      setRec(false);
    };
    window.addEventListener('keydown', h, true);
    return () => {
      w.__recordingHotkey = false;
      window.removeEventListener('keydown', h, true);
    };
  }, [rec, onChange]);
  return (
    <button onClick={() => setRec(true)} className={cls('min-w-[140px] rounded-[8px] border px-3 py-1.5 text-sm', rec ? 'border-accent text-accent-2' : 'border-line hover:bg-hover')}>
      {rec ? t('settings.controls.press') : <Kbd>{value}</Kbd>}
    </button>
  );
}

function useGamepadName() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setName([...(navigator.getGamepads?.() ?? [])].find(Boolean)?.id ?? null);
    tick();
    const id = setInterval(tick, 1000);
    window.addEventListener('gamepadconnected', tick);
    window.addEventListener('gamepaddisconnected', tick);
    return () => {
      clearInterval(id);
      window.removeEventListener('gamepadconnected', tick);
      window.removeEventListener('gamepaddisconnected', tick);
    };
  }, []);
  return name;
}

function cmpVersion(a: string, b: string) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

const CHANGELOG = [
  { v: '1.0.0', ru: 'Первый выпуск: библиотека, 11 платформ, рулетка в 6 режимах, статистика, итоги, достижения, челленджи, совместная рулетка.', en: 'First release: library, 11 platforms, roulette with 6 modes, stats, wrapped, achievements, challenges, group roulette.' },
];

const LICENSES: [string, string][] = [
  ['Tauri', 'MIT / Apache-2.0'],
  ['React', 'MIT'],
  ['Motion', 'MIT'],
  ['Lucide', 'ISC'],
  ['Simple Icons', 'CC0-1.0'],
  ['Inter (Fontsource)', 'OFL-1.1'],
  ['Zustand', 'MIT'],
  ['TanStack Virtual', 'MIT'],
  ['html-to-image', 'MIT'],
  ['Tailwind CSS', 'MIT'],
  ['rusqlite / SQLite', 'MIT / Public Domain'],
  ['sysinfo', 'MIT'],
  ['reqwest', 'MIT / Apache-2.0'],
  ['serde', 'MIT / Apache-2.0'],
  ['winreg', 'MIT'],
  ['roxmltree', 'MIT / Apache-2.0'],
];

export default function SettingsPage({ section: initial }: { section?: string }) {
  const { t, l } = useT();
  const s = useSettings();
  const games = useLibrary((x) => x.games);
  const app = useApp();
  const [section, setSection] = useState<Section>((initial as Section) || 'general');
  const [autostart, setAutostart] = useState(false);
  const [cache, setCache] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const pad = useGamepadName();

  useEffect(() => void autostartEnabled().then(setAutostart).catch(() => undefined), []);
  useEffect(() => {
    if (section === 'library') void api.cacheInfo().then(setCache);
  }, [section]);

  const restart = () => void relaunch();

  // ---------- data ----------
  const exportLib = async () => {
    const path = await save({ defaultPath: 'vo-chto-igrat-library.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (!path) return;
    const lib = useLibrary.getState();
    await api.writeText(path, JSON.stringify({ app: 'vo-chto-igrat', version: 1, exportedAt: Date.now(), games: lib.games, collections: lib.collections }, null, 2));
    toast({ kind: 'success', title: t('settings.data.exported'), text: path });
  };
  const importLib = async () => {
    const path = await open({ filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (typeof path !== 'string') return;
    try {
      const data = JSON.parse(await api.readText(path)) as { games?: Game[]; collections?: Collection[] };
      if (!Array.isArray(data.games)) throw new Error('format');
      let n = 0;
      for (const g of data.games) {
        if (!g?.id || !g.name) continue;
        await api.gameSave(g);
        n++;
      }
      if (Array.isArray(data.collections)) {
        const cur = useLibrary.getState().collections;
        const merged = [...cur, ...data.collections.filter((c) => !cur.some((x) => x.id === c.id))];
        await useLibrary.getState().saveCollections(merged);
      }
      await useLibrary.getState().reloadGames();
      queueMetadata(useLibrary.getState().games);
      toast({ kind: 'success', title: t('settings.data.imported', { n }) });
    } catch {
      toast({ kind: 'error', title: t('settings.data.importError') });
    }
  };
  const backup = async () => {
    const d = new Date().toISOString().slice(0, 10);
    const path = await save({ defaultPath: `vo-chto-igrat-backup-${d}.db`, filters: [{ name: 'Backup', extensions: ['db'] }] });
    if (!path) return;
    try {
      await api.backupDb(path);
      toast({ kind: 'success', title: t('settings.data.backupDone'), text: path });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    }
  };
  const restore = async () => {
    const path = await open({ filters: [{ name: 'Backup', extensions: ['db'] }] });
    if (typeof path !== 'string') return;
    if (!(await ask({ title: t('settings.data.restoreTitle'), text: t('settings.data.restoreText'), danger: true }))) return;
    try {
      await api.restoreDb(path);
      toast({ kind: 'success', title: t('settings.data.restored') });
      setTimeout(restart, 800);
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    }
  };
  const wipe = async () => {
    if (!(await ask({ title: t('settings.data.wipeTitle'), text: t('settings.data.wipeText'), danger: true, confirm: t('common.delete') }))) return;
    await api.wipeData();
    restart();
  };
  const clearCache = async () => {
    await api.cacheClear();
    await useLibrary.getState().reloadGames();
    setCache(await api.cacheInfo());
    toast({ kind: 'success', title: t('settings.library.cacheCleared') });
  };
  const checkUpdates = async () => {
    if (!s.updateUrl.trim()) return toast({ kind: 'info', title: t('settings.about.notConfigured') });
    setChecking(true);
    try {
      const res = await fetch(s.updateUrl.trim(), { cache: 'no-store' });
      const j = (await res.json()) as { version?: string; url?: string };
      if (j.version && cmpVersion(j.version.replace(/^v/, ''), app.version) > 0) {
        toast({ kind: 'success', title: t('settings.about.available', { v: j.version }), action: j.url ? { label: t('common.open'), run: () => void api.openExternal(j.url!) } : undefined });
      } else toast({ kind: 'success', title: t('settings.about.upToDate') });
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    } finally {
      setChecking(false);
    }
  };

  const pickSound = async (key: 'tickSound' | 'winSound') => {
    const f = await open({ filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a'] }] });
    if (typeof f !== 'string') return;
    try {
      s.set({ roulette: { [key]: await api.importFile(f, 'sound') } });
      setTimeout(() => sound.preloadCustom(), 50);
    } catch (e) {
      toast({ kind: 'error', title: errText(e) });
    }
  };

  const START_PAGES: RouteName[] = ['home', 'library', 'roulette', 'favorites', 'stats'];
  const navKey = (r: RouteName) => `nav.${r}` as TKey;

  return (
    <div className="flex min-h-full">
      <aside className="w-[220px] shrink-0 border-r border-line p-4">
        <div className="t-title mb-4 px-2">{t('settings.title')}</div>
        <nav className="space-y-0.5">
          {SECTIONS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                sound.play('click');
                setSection(id);
                useRouter.getState().replace('settings', { section: id });
              }}
              className={cls('flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-sm', section === id ? 'bg-hover font-medium text-fg' : 'text-fg-2 hover:bg-hover/60 hover:text-fg')}
            >
              <Icon size={17} />
              {t(`settings.sections.${id}`)}
            </button>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1 px-8 py-6">
        <div className="max-w-[760px]">
          <h2 className="t-title mb-6">{t(`settings.sections.${section}`)}</h2>

          {section === 'general' && (
            <>
              <Group>
                <Row label={t('settings.general.autostart')}>
                  <Toggle
                    checked={autostart}
                    onChange={async (v) => {
                      try {
                        if (v) await enableAutostart();
                        else await disableAutostart();
                        setAutostart(await autostartEnabled());
                      } catch (e) {
                        toast({ kind: 'error', title: errText(e) });
                      }
                    }}
                  />
                </Row>
                <Row label={t('settings.general.startMinimized')} hint={t('settings.general.startMinimizedHint')}>
                  <Toggle checked={s.startMinimized} onChange={(v) => s.set({ startMinimized: v })} />
                </Row>
                <Row label={t('settings.general.closeBehavior')}>
                  <Segmented value={s.closeBehavior} onChange={(v) => s.set({ closeBehavior: v })} options={[{ value: 'tray', label: t('settings.general.closeTray') }, { value: 'exit', label: t('settings.general.closeExit') }]} />
                </Row>
                <Row label={t('settings.general.rememberWindow')}>
                  <Toggle checked={s.rememberWindow} onChange={(v) => s.set({ rememberWindow: v })} />
                </Row>
                <Row label={t('settings.general.startPage')}>
                  <Select className="w-[200px]" value={s.startPage} onChange={(v) => s.set({ startPage: v })} options={START_PAGES.map((p) => ({ value: p, label: t(navKey(p)) }))} />
                </Row>
                <Row label={t('settings.general.notifications')} hint={t('settings.general.notificationsHint')}>
                  <Toggle checked={s.notifications} onChange={(v) => s.set({ notifications: v })} />
                </Row>
              </Group>
            </>
          )}

          {section === 'appearance' && (
            <>
              <Group title={t('settings.appearance.theme')}>
                <div className="grid grid-cols-4 gap-2 p-4">
                  {(['dark', 'light', 'amoled', 'system'] as ThemeSetting[]).map((th) => (
                    <Radio key={th} checked={s.theme === th} onChange={() => s.set({ theme: th })} label={t(`settings.appearance.themes.${th}`)} />
                  ))}
                </div>
              </Group>
              <Group title={t('settings.appearance.accent')}>
                <div className="flex flex-wrap items-center gap-3 p-4">
                  {ACCENTS.map((c) => (
                    <button key={c} aria-label={c} onClick={() => s.set({ accent: c })} className="flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-110" style={{ background: c }}>
                      {s.accent.toLowerCase() === c.toLowerCase() && <Check size={16} className="text-white" />}
                    </button>
                  ))}
                  <label className="ml-2 flex cursor-pointer items-center gap-2 text-sm text-fg-2">
                    <input type="color" value={s.accent} onChange={(e) => s.set({ accent: e.target.value })} className="h-9 w-9 cursor-pointer rounded-full border border-line bg-transparent" />
                    {t('settings.appearance.custom')}
                  </label>
                </div>
              </Group>
              <Group>
                <Row label={t('settings.appearance.scale')} column>
                  <Slider value={s.scale} min={0.8} max={1.5} step={0.05} onChange={(v) => s.set({ scale: Math.round(v * 100) / 100 })} format={(v) => `${Math.round(v * 100)}%`} />
                </Row>
                <Row label={t('settings.appearance.motion')}>
                  <Segmented
                    value={s.motion}
                    onChange={(v) => s.set({ motion: v })}
                    options={[
                      { value: 'full', label: t('settings.appearance.motionFull') },
                      { value: 'reduced', label: t('settings.appearance.motionReduced') },
                      { value: 'off', label: t('settings.appearance.motionOff') },
                    ]}
                  />
                </Row>
                <Row label={t('settings.appearance.blur')}>
                  <Toggle checked={s.blur} onChange={(v) => s.set({ blur: v })} />
                </Row>
                <Row label={t('settings.appearance.cardSize')}>
                  <Segmented
                    value={s.cardSize}
                    onChange={(v) => s.set({ cardSize: v })}
                    options={[
                      { value: 'small', label: t('settings.appearance.small') },
                      { value: 'medium', label: t('settings.appearance.medium') },
                      { value: 'large', label: t('settings.appearance.large') },
                    ]}
                  />
                </Row>
              </Group>
            </>
          )}

          {section === 'language' && (
            <Group title={t('settings.language.title')}>
              <div className="grid gap-2 p-4">
                {(['ru', 'en', 'auto'] as const).map((x) => (
                  <Radio key={x} checked={s.language === x} onChange={() => s.set({ language: x })} label={t(`settings.language.${x}`)} />
                ))}
              </div>
            </Group>
          )}

          {section === 'sound' && (
            <Group>
              <Row label={t('settings.sound.mute')}>
                <Toggle checked={s.sound.muted} onChange={(v) => s.set({ sound: { muted: v } })} />
              </Row>
              <Row label={t('settings.sound.volume')} column>
                <Slider value={s.sound.volume} min={0} max={1} step={0.05} disabled={s.sound.muted} onChange={(v) => s.set({ sound: { volume: v } })} format={(v) => `${Math.round(v * 100)}%`} />
              </Row>
              {(
                [
                  ['ui', 'click'],
                  ['roulette', 'win'],
                  ['notify', 'notify'],
                  ['achievement', 'achievement'],
                ] as const
              ).map(([k, snd]) => (
                <Row key={k} label={t(`settings.sound.${k}`)}>
                  <div className="flex items-center gap-2">
                    <IconButton label={t('settings.sound.test')} size="sm" disabled={s.sound.muted} onClick={() => sound.play(snd, { force: true })} silent>
                      <Play size={14} />
                    </IconButton>
                    <Toggle checked={s.sound[k]} disabled={s.sound.muted} onChange={(v) => s.set({ sound: { [k]: v } })} />
                  </div>
                </Row>
              ))}
            </Group>
          )}

          {section === 'roulette' && (
            <Group>
              <Row label={t('settings.roulette.mode')}>
                <Select className="w-[220px]" value={s.roulette.mode} onChange={(v) => s.set({ roulette: { mode: v } })} options={(['classic', 'wheel', 'quick', 'battle', 'time', 'surprise'] as const).map((m) => ({ value: m, label: t(`roulette.modes.${m}`) }))} />
              </Row>
              <Row label={t('settings.roulette.duration')} column>
                <Slider value={s.roulette.duration} min={3} max={15} step={1} onChange={(v) => s.set({ roulette: { duration: v } })} format={(v) => t('settings.roulette.seconds', { n: v })} />
              </Row>
              <Row label={t('settings.roulette.speed')}>
                <Segmented
                  value={String(s.roulette.speed)}
                  onChange={(v) => s.set({ roulette: { speed: Number(v) } })}
                  options={[
                    { value: '1', label: t('settings.roulette.speedSlow') },
                    { value: '2', label: '×2' },
                    { value: '3', label: t('settings.roulette.speedFast') },
                  ]}
                />
              </Row>
              <Row label={t('settings.roulette.recent')} column>
                <Slider value={s.roulette.excludeRecent} min={0} max={10} step={1} onChange={(v) => s.set({ roulette: { excludeRecent: v } })} format={(v) => (v ? t('settings.roulette.recentN', { n: v }) : t('common.off'))} />
              </Row>
              {(['tickSound', 'winSound'] as const).map((k) => (
                <Row key={k} label={t(k === 'tickSound' ? 'settings.roulette.tick' : 'settings.roulette.win')} hint={s.roulette[k] ? s.roulette[k]!.split(/[\\/]/).pop() : t('settings.roulette.default')}>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => pickSound(k)}>
                      {t('common.choose')}
                    </Button>
                    {s.roulette[k] && (
                      <Button size="sm" variant="ghost" onClick={() => s.set({ roulette: { [k]: null } })}>
                        {t('common.reset')}
                      </Button>
                    )}
                  </div>
                </Row>
              ))}
            </Group>
          )}

          {section === 'library' && (
            <>
              <Group title={t('settings.library.folders')}>
                <div className="space-y-2 p-4">
                  {s.library.folders.length === 0 && <div className="text-fg-3">{t('settings.library.foldersEmpty')}</div>}
                  {s.library.folders.map((f) => (
                    <div key={f} className="flex h-10 items-center gap-3 rounded-[8px] border border-line pr-1 pl-3">
                      <FolderOpen size={16} className="text-fg-3" />
                      <span className="flex-1 truncate">{f}</span>
                      <IconButton label={t('common.remove')} size="sm" onClick={() => s.set({ library: { folders: s.library.folders.filter((x) => x !== f) } })}>
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    icon={<FolderPlus size={16} />}
                    onClick={async () => {
                      const f = await open({ directory: true });
                      if (typeof f === 'string' && !s.library.folders.includes(f)) s.set({ library: { folders: [...s.library.folders, f] } });
                    }}
                  >
                    {t('onboarding.addFolder')}
                  </Button>
                </div>
              </Group>
              <Group>
                <Row label={t('settings.library.autoScan')}>
                  <Toggle checked={s.library.autoScan} onChange={(v) => s.set({ library: { autoScan: v } })} />
                </Row>
                <Row label={t('settings.library.platforms')} hint={`${s.library.platforms.length} / ${ALL_PLATFORMS.length}`}>
                  <Button size="sm" onClick={() => go('platforms')}>
                    {t('settings.library.manage')}
                  </Button>
                </Row>
                <Row label={t('settings.library.refreshMeta')}>
                  <Button size="sm" onClick={() => queueMetadata(games, true)}>
                    {t('common.retry')}
                  </Button>
                </Row>
                <Row label={t('settings.library.sgdb')} hint={t('settings.library.sgdbHint')} column>
                  <Input type="password" value={s.library.sgdbKey} onChange={(e) => s.set({ library: { sgdbKey: e.target.value.trim() } })} placeholder="••••••••" autoComplete="off" />
                </Row>
                <Row label={t('settings.library.cache')} hint={cache !== null ? t('settings.library.cacheSize', { size: fmtBytes(cache) }) : '…'}>
                  <Button size="sm" variant="danger" onClick={clearCache}>
                    {t('settings.library.clearCache')}
                  </Button>
                </Row>
              </Group>
            </>
          )}

          {section === 'controls' && (
            <>
              <Group title={t('settings.controls.hotkeys')}>
                {(Object.keys(DEFAULT_HOTKEYS) as HotkeyAction[]).map((a) => (
                  <Row key={a} label={t(`settings.controls.actions.${a}`)}>
                    <HotkeyRecorder value={s.hotkeys[a]} onChange={(v) => s.set({ hotkeys: { [a]: v } })} />
                  </Row>
                ))}
                <div className="px-5 py-3">
                  <Button size="sm" variant="ghost" icon={<RotateCcw size={14} />} onClick={() => s.set({ hotkeys: { ...DEFAULT_HOTKEYS } })}>
                    {t('settings.controls.reset')}
                  </Button>
                </div>
              </Group>
              <Group>
                <Row label={t('settings.controls.gamepad')} hint={t('settings.controls.gamepadHint')}>
                  <Toggle checked={s.gamepad} onChange={(v) => s.set({ gamepad: v })} />
                </Row>
                <div className="flex items-center gap-2 px-5 py-3 text-fg-2">
                  <Gamepad2 size={16} className={pad ? 'text-success' : 'text-fg-3'} />
                  <span className="t-small truncate">{pad ? t('settings.controls.gamepadConnected', { name: pad }) : t('settings.controls.gamepadNone')}</span>
                </div>
              </Group>
            </>
          )}

          {section === 'data' && (
            <>
              <Group>
                <Row label={t('settings.data.exportLib')} hint={t('settings.data.exportLibHint')}>
                  <Button size="sm" onClick={exportLib}>
                    {t('settings.data.exportLib')}
                  </Button>
                </Row>
                <Row label={t('settings.data.importLib')}>
                  <Button size="sm" onClick={importLib}>
                    {t('settings.data.importLib')}
                  </Button>
                </Row>
                <Row label={t('settings.data.backup')} hint={t('settings.data.backupHint')}>
                  <Button size="sm" onClick={backup}>
                    {t('settings.data.backup')}
                  </Button>
                </Row>
                <Row label={t('settings.data.restore')}>
                  <Button size="sm" onClick={restore}>
                    {t('settings.data.restore')}
                  </Button>
                </Row>
              </Group>
              <Group>
                <Row label={t('settings.data.clearHistory')}>
                  <Button size="sm" variant="ghost" onClick={() => go('history')}>
                    {t('common.open')}
                  </Button>
                </Row>
                <Row label={t('settings.data.clearCache')}>
                  <Button size="sm" variant="ghost" onClick={clearCache}>
                    {t('common.clear')}
                  </Button>
                </Row>
                <Row label={t('settings.data.resetSettings')}>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (await ask({ title: t('settings.data.resetTitle'), text: t('settings.data.resetText') })) s.reset();
                    }}
                  >
                    {t('common.reset')}
                  </Button>
                </Row>
                <Row label={t('settings.data.wipe')}>
                  <Button size="sm" variant="danger" onClick={wipe}>
                    {t('common.delete')}
                  </Button>
                </Row>
              </Group>
              <Group>
                <Row label={t('settings.data.dataDir')} hint={app.dataDir}>
                  <Button size="sm" variant="ghost" icon={<FolderOpen size={15} />} onClick={() => void api.openFolder(app.dataDir)}>
                    {t('common.open')}
                  </Button>
                </Row>
                {app.portable && <Row label={t('settings.data.portable')}>{t('common.on')}</Row>}
              </Group>
            </>
          )}

          {section === 'about' && (
            <>
              <Card className="mb-6 flex items-center gap-5 p-6">
                <Logo size={64} />
                <div className="min-w-0 flex-1">
                  <div className="t-h">{t('app.name')}</div>
                  <div className="text-fg-2">{t('settings.about.version', { v: app.version })}</div>
                  <p className="t-small mt-1 text-fg-3">{t('settings.about.description')}</p>
                </div>
                <Button loading={checking} onClick={checkUpdates}>
                  {checking ? t('settings.about.checking') : t('settings.about.check')}
                </Button>
              </Card>
              <Group>
                <Row label={t('settings.about.updateUrl')} column>
                  <Input value={s.updateUrl} onChange={(e) => s.set({ updateUrl: e.target.value })} placeholder="https://…/latest.json" />
                </Row>
              </Group>
              <Group title={t('settings.about.changelog')}>
                {CHANGELOG.map((c) => (
                  <Row key={c.v} label={c.v} hint={l({ ru: c.ru, en: c.en })}>
                    {null}
                  </Row>
                ))}
              </Group>
              <Group title={t('settings.about.tech')}>
                <div className="p-4 text-fg-2">Tauri 2 · Rust · React 18 · TypeScript · Tailwind CSS 4 · Motion · SQLite · WebView2 · Lucide · Inter</div>
              </Group>
              <Group title={t('settings.about.licenses')}>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 p-4">
                  {LICENSES.map(([n, lic]) => (
                    <div key={n} className="flex justify-between gap-3 text-sm">
                      <span>{n}</span>
                      <span className="text-fg-3">{lic}</span>
                    </div>
                  ))}
                </div>
              </Group>
              <p className="t-small px-1 text-fg-3">{t('settings.about.disclaimer')}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
