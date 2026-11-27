import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, LogIn, LogOut, PlugZap, RefreshCw, Search, Settings2, XCircle } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings, ALL_PLATFORMS } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { ask, toast } from '@/store/ui';
import { api, errText } from '@/lib/api';
import { getProfiles, resolveSteamId } from '@/lib/steam';
import { steamErrorText, syncAll, syncLocal, syncSteam, useSync } from '@/lib/sync';
import { fmtAgo, fmtHours, cls } from '@/lib/format';
import type { PlatformId, PlatformInfo } from '@/lib/types';
import { Button } from '@/ui/Button';
import { Badge, Card, Spinner } from '@/ui/Feedback';
import { Field, Input, Toggle } from '@/ui/Controls';
import { PlatformIcon } from '@/ui/icons';

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0">
      <div className="t-small truncate text-fg-3">{label}</div>
      <div className="tabular truncate font-semibold">{value}</div>
    </div>
  );
}

function SyncBadge({ p }: { p: string }) {
  const { t } = useT();
  const st = useSync((s) => s.status[p]);
  if (!st) return null;
  if (st.state === 'running')
    return (
      <span className="t-small flex items-center gap-1.5 text-fg-2">
        <Spinner size={12} /> {t('sync.running')}
      </span>
    );
  if (st.state === 'error')
    return (
      <span className="t-small flex max-w-[360px] items-center gap-1.5 truncate text-danger" title={st.message ?? ''}>
        <XCircle size={13} /> {st.message}
      </span>
    );
  if (st.state === 'ok')
    return (
      <span className="t-small flex items-center gap-1.5 text-success">
        <CheckCircle2 size={13} /> {t('sync.found', { n: st.games ?? 0 })}
      </span>
    );
  return null;
}

function SteamCard() {
  const { t, lang } = useT();
  const acc = useSettings((s) => s.accounts);
  const set = useSettings((s) => s.set);
  const steam = useSync((s) => s.steam);
  const index = useSync((s) => s.achIndex);
  const games = useLibrary((s) => s.games);
  const [key, setKey] = useState(acc.steamKey);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const installed = games.filter((g) => g.platform === 'steam' && g.installed).length;
  const connected = !!acc.steamId && !!steam;
  const achUnlocked = Object.values(index).reduce((a, e) => a + e.unlocked, 0);

  const run = async (name: string, fn: () => Promise<unknown>) => {
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      toast({ kind: 'error', title: steamErrorText(e) });
    } finally {
      setBusy(null);
    }
  };

  const login = () =>
    run('login', async () => {
      const id = await api.steamLogin();
      set({ accounts: { steamId: id } });
      toast({ kind: 'success', title: t('steam.loggedIn') });
      if (useSettings.getState().accounts.steamKey) await syncSteam();
    });

  const useManual = () =>
    run('manual', async () => {
      const id = await resolveSteamId(useSettings.getState().accounts.steamKey, manual);
      set({ accounts: { steamId: id } });
      setManual('');
      await syncSteam();
    });

  const check = () =>
    run('check', async () => {
      const [p] = await getProfiles(acc.steamKey, [acc.steamId]);
      toast({ kind: p ? 'success' : 'error', title: p ? t('steam.checkOk', { name: p.personaname }) : t('steam.errNoId') });
    });

  const disconnect = async () => {
    set({ accounts: { steamId: '' } });
    useSync.setState({ steam: null });
    await api.kvSet('steamAccount', null);
    toast({ kind: 'info', title: t('steam.disconnected') });
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 border-b border-line p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-[#171a21] text-white">
          <PlatformIcon id="steam" size={26} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="t-h">Steam</span>
            <Badge tone={connected ? 'success' : 'neutral'}>{connected ? t('plat.connected') : t('plat.notConnected')}</Badge>
          </div>
          <div className="t-small text-fg-3">{t('plat.steamNote')}</div>
        </div>
        <SyncBadge p="steam" />
      </div>

      {connected && steam && (
        <div className="space-y-4 border-b border-line bg-bg/40 p-5">
          <div className="flex items-center gap-4">
            <img src={steam.avatar} alt="" className="h-14 w-14 shrink-0 rounded-[10px]" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{steam.name}</div>
              <div className="t-small truncate text-fg-3">SteamID64 {steam.steamId}</div>
              {!steam.public && <div className="t-small text-warning">{t('steam.errPrivate')}</div>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-6">
            <Stat label={t('plat.games')} value={steam.owned} />
            <Stat label={t('plat.installed')} value={installed} />
            <Stat label={t('plat.notInstalled')} value={Math.max(0, steam.owned - installed)} />
            <Stat label={t('plat.playtime')} value={fmtHours(steam.playtimeMin * 60, lang)} />
            <Stat label={t('plat.achievements')} value={achUnlocked} />
            <Stat label={t('plat.lastSync')} value={fmtAgo(Math.floor(steam.syncedAt / 1000), lang)} />
          </div>
        </div>
      )}

      <div className="space-y-4 p-5">
        <Field label={t('steam.key')} hint={t('steam.keyHint')}>
          <div className="flex flex-wrap gap-2">
            <Input className="min-w-[220px] flex-1" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="••••••••••••••••••••••••••••••••" />
            <Button disabled={key.trim() === acc.steamKey} onClick={() => set({ accounts: { steamKey: key.trim() } })} icon={<KeyRound size={15} />}>
              {t('common.save')}
            </Button>
            <Button variant="ghost" icon={<ExternalLink size={15} />} onClick={() => void api.openExternal('https://steamcommunity.com/dev/apikey')}>
              {t('steam.getKey')}
            </Button>
          </div>
        </Field>
        {!connected && (
          <div className="grid gap-3 md:grid-cols-[auto_1fr]">
            <Button variant="primary" icon={<LogIn size={16} />} loading={busy === 'login'} onClick={login}>
              {t('steam.login')}
            </Button>
            <div className="flex gap-2">
              <Input className="flex-1" value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t('steam.manualPlaceholder')} />
              <Button disabled={!manual.trim() || !acc.steamKey} loading={busy === 'manual'} onClick={useManual}>
                {t('plat.connect')}
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button icon={<RefreshCw size={15} />} disabled={!acc.steamKey || !acc.steamId} loading={busy === 'sync'} onClick={() => run('sync', () => syncSteam({ achievementsLimit: 80 }))}>
            {t('plat.sync')}
          </Button>
          <Button variant="ghost" icon={<Search size={15} />} loading={busy === 'local'} onClick={() => run('local', () => syncLocal('steam'))}>
            {t('plat.findInstalled')}
          </Button>
          <Button variant="ghost" icon={<ExternalLink size={15} />} onClick={() => api.openLauncher('steam').catch((e) => toast({ kind: 'error', title: errText(e) }))}>
            {t('plat.openLauncher')}
          </Button>
          <Button variant="ghost" icon={<PlugZap size={15} />} disabled={!acc.steamKey || !acc.steamId} loading={busy === 'check'} onClick={check}>
            {t('plat.check')}
          </Button>
          {acc.steamId && (
            <Button variant="ghost" icon={<LogOut size={15} />} onClick={disconnect} className="ml-auto !text-danger">
              {t('plat.disconnect')}
            </Button>
          )}
        </div>
        <p className="t-small text-fg-3">{t('steam.privacy')}</p>
      </div>
    </Card>
  );
}

function LocalCard({ p, info }: { p: PlatformId; info?: PlatformInfo }) {
  const { t, lang } = useT();
  const enabled = useSettings((s) => s.library.platforms.includes(p));
  const platforms = useSettings((s) => s.library.platforms);
  const set = useSettings((s) => s.set);
  const games = useLibrary((s) => s.games);
  const sessions = useLibrary((s) => s.sessions);
  const log = useSync((s) => s.log.find((l) => l.platform === p));
  const [busy, setBusy] = useState(false);
  const mine = games.filter((g) => g.platform === p);
  const installed = mine.filter((g) => g.installed).length;
  const ids = new Set(mine.map((g) => g.id));
  const tracked = sessions.filter((s) => ids.has(s.gameId)).reduce((a, s) => a + s.duration, 0);

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-hover text-fg">
          <PlatformIcon id={p} size={21} color />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{t(`platform.${p}`)}</span>
            {info && <Badge tone={info.launcherFound ? 'success' : 'neutral'}>{info.launcherFound ? t('onboarding.detected') : t('onboarding.notDetected')}</Badge>}
          </div>
          <p className="t-small mt-0.5 text-fg-3">{t(`platformNote.${p}`)}</p>
          <p className="t-small mt-1 text-fg-3">{t('plat.noAccountApi')}</p>
        </div>
        <Toggle
          label={t('plat.integration')}
          checked={enabled}
          onChange={async (v) => {
            set({ library: { platforms: v ? [...platforms, p] : platforms.filter((x) => x !== p) } });
            // Выключили платформу — предложить убрать её игры (они не вернутся при следующем поиске)
            if (!v && mine.length && (await ask({ title: t('plat.removeGamesTitle', { n: mine.length }), text: t('plat.removeGamesText'), confirm: t('plat.removeGames'), danger: true }))) {
              for (const g of mine) await useLibrary.getState().remove(g.id);
              toast({ kind: 'success', title: t('plat.removedGames', { n: mine.length }) });
            }
          }}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 sm:grid-cols-4">
        <Stat label={t('plat.games')} value={mine.length} />
        <Stat label={t('plat.installed')} value={installed} />
        <Stat label={t('plat.tracked')} value={fmtHours(tracked, lang)} />
        <Stat label={t('plat.lastSync')} value={log ? fmtAgo(Math.floor(log.ts / 1000), lang) : t('common.never')} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          icon={<Search size={14} />}
          loading={busy}
          disabled={!enabled}
          onClick={async () => {
            setBusy(true);
            await syncLocal(p);
            setBusy(false);
          }}
        >
          {t('plat.findInstalled')}
        </Button>
        <Button size="sm" variant="ghost" icon={<ExternalLink size={14} />} disabled={!info?.launcherFound} onClick={() => api.openLauncher(p).catch((e) => toast({ kind: 'error', title: errText(e) }))}>
          {t('plat.openLauncher')}
        </Button>
        <div className="ml-auto">
          <SyncBadge p={p} />
        </div>
      </div>
    </Card>
  );
}

export function PlatformsPanel() {
  const { t, lang } = useT();
  const [info, setInfo] = useState<PlatformInfo[]>([]);
  const running = useSync((s) => s.running);
  const log = useSync((s) => s.log);
  const others = useMemo(() => ALL_PLATFORMS.filter((p) => p !== 'steam'), []);
  const refresh = () => void api.platformsInfo().then(setInfo);
  useEffect(refresh, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={<RefreshCw size={16} className={cls(running && 'animate-spin-slow')} />} loading={running} onClick={() => void syncAll()}>
          {t('sync.all')}
        </Button>
        <Button variant="ghost" icon={<Settings2 size={16} />} onClick={refresh}>
          {t('plat.check')}
        </Button>
      </div>
      <SteamCard />
      <div className="grid gap-3 xl:grid-cols-2">
        {others.map((p) => (
          <LocalCard key={p} p={p} info={info.find((i) => i.id === p)} />
        ))}
      </div>
      {log.length > 0 && (
        <Card className="p-4">
          <div className="t-h mb-2">{t('sync.history')}</div>
          <div className="max-h-[260px] divide-y divide-line overflow-auto">
            {log.slice(0, 40).map((l, i) => (
              <div key={i} className="flex items-center gap-3 py-2 text-[13px]">
                {l.ok ? <CheckCircle2 size={14} className="text-success" /> : <XCircle size={14} className="text-danger" />}
                <span className="w-40 shrink-0 truncate font-medium">{t(`platform.${l.platform as PlatformId}`)}</span>
                <span className="min-w-0 flex-1 truncate text-fg-2">{l.ok ? t('sync.found', { n: l.games }) + (l.message ? ` · ${l.message}` : '') : l.message}</span>
                <span className="t-small shrink-0 text-fg-3">{fmtAgo(Math.floor(l.ts / 1000), lang)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
