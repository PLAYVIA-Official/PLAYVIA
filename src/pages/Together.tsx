import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Crown, Dices, Gamepad2, LogIn, LogOut, Plug, Plus, Server, ThumbsUp, UserPlus, Users } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { useProfile } from '@/store/profile';
import { useProgress } from '@/store/progress';
import { toast } from '@/store/ui';
import { gameKey, useRoom } from '@/features/friends/room';
import { CaseStrip, type StripHandle } from '@/features/roulette/CaseStrip';
import { buildStrip } from '@/features/roulette/engine';
import { Page, PageHeader } from '@/ui/Page';
import { Button, IconButton } from '@/ui/Button';
import { Badge, Card, EmptyState, SectionTitle } from '@/ui/Feedback';
import { Field, Input } from '@/ui/Controls';
import { Modal } from '@/ui/Overlays';
import { Cover } from '@/ui/GameArt';
import { mulberry32, cls } from '@/lib/format';
import { sound } from '@/lib/sound';
import type { Game } from '@/lib/types';

export default function TogetherPage() {
  const { t } = useT();
  const server = useSettings((s) => s.roomServer);
  const set = useSettings((s) => s.set);
  const shareLibrary = useProfile((s) => s.shareLibrary);
  const games = useLibrary((s) => s.games);
  const r = useRoom();
  const [url, setUrl] = useState(server);
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState(false);
  const [winner, setWinner] = useState<Game | null>(null);
  const strip = useRef<StripHandle>(null);
  const handled = useRef<number | null>(null);

  const byKey = useMemo(() => {
    const m = new Map<string, Game>();
    for (const g of games) m.set(gameKey(g), g);
    return m;
  }, [games]);

  const me = r.room?.members.find((m) => m.id === r.you);
  const isHost = r.room?.host === r.you;
  const allReady = !!r.room && r.room.members.length > 0 && r.room.members.every((m) => m.ready);
  const myVote = r.room?.common.find((c) => c.voters.includes(r.you ?? ''))?.key;
  const idle = useMemo(() => {
    const pool = (r.room?.common ?? []).map((c) => byKey.get(c.key)).filter((g): g is Game => !!g);
    return pool.length ? buildStrip(pool, pool[0], Math.random, 14, 7) : [];
  }, [r.room?.common, byKey]);

  // Синхронная прокрутка: все клиенты строят одинаковую ленту из seed и стартуют в момент startAt
  useEffect(() => {
    const ev = r.spin;
    if (!ev || handled.current === ev.seed) return;
    handled.current = ev.seed;
    const pool = ev.pool.map((k) => byKey.get(k)).filter((g): g is Game => !!g);
    const win = byKey.get(ev.winner);
    if (!win || !pool.length) return;
    const len = 70;
    const items = buildStrip(pool, win, mulberry32(ev.seed), len, len - 8);
    const delay = Math.max(0, ev.startAt - (Date.now() + r.offset));
    setWinner(null);
    const id = setTimeout(async () => {
      sound.play('whoosh');
      await strip.current?.spin(items, len - 8, 6000);
      sound.play('win');
      setWinner(win);
      useProgress.getState().bump('roomSpins');
      void useLibrary.getState().addHistory('roulette', win.id, { mode: 'room' });
    }, delay);
    return () => clearTimeout(id);
  }, [r.spin, byKey, r.offset]);

  useEffect(() => {
    if (r.error && r.error !== 'connect') toast({ kind: 'error', title: t(`friends.errors.${r.error as 'not_found'}`) ?? r.error });
  }, [r.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const connect = async () => {
    set({ roomServer: url.trim() });
    await useRoom.getState().connect(url.trim());
  };
  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast({ kind: 'success', title: t('common.copied') });
  };

  // ---------- не подключены ----------
  if (r.status !== 'connected') {
    return (
      <Page>
        <PageHeader title={t('nav2.together')} subtitle={t('friends.subtitle')} />
        <Card className="max-w-[720px] p-6">
          <div className="mb-4 flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-hover text-fg-2">
              <Server size={22} />
            </div>
            <div>
              <div className="t-h">{t('friends.offline')}</div>
              <p className="mt-1 text-fg-2">{t('friends.offlineText')}</p>
            </div>
          </div>
          <Field label={t('friends.server')}>
            <div className="flex gap-2">
              <Input className="flex-1" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ws://localhost:8787" onKeyDown={(e) => e.key === 'Enter' && void connect()} />
              <Button variant="primary" icon={<Plug size={16} />} loading={r.status === 'connecting'} onClick={connect}>
                {r.status === 'connecting' ? t('friends.connecting') : t('friends.connect')}
              </Button>
            </div>
          </Field>
          {r.status === 'error' && <p className="t-small mt-2 text-danger">{t('friends.connectError', { url })}</p>}
        </Card>
      </Page>
    );
  }

  // ---------- подключены, без комнаты ----------
  if (!r.room) {
    return (
      <Page>
        <PageHeader
          title={t('nav2.together')}
          subtitle={t('friends.subtitle')}
          actions={
            <Button variant="ghost" onClick={() => r.disconnect()}>
              {t('friends.disconnect')}
            </Button>
          }
        />
        {!shareLibrary && <Card className="mb-4 border-[color-mix(in_oklab,var(--warning)_40%,transparent)] p-4 text-warning">{t('friends.privacyOff')}</Card>}
        <div className="grid max-w-[900px] grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="p-6">
            <Plus size={24} className="mb-3 text-accent-2" />
            <div className="t-h">{t('friends.createRoom')}</div>
            <p className="mt-1 mb-5 text-fg-2">{t('friends.createHint')}</p>
            <Button variant="primary" onClick={() => r.create()}>
              {t('friends.createRoom')}
            </Button>
          </Card>
          <Card className="p-6">
            <LogIn size={24} className="mb-3 text-accent-2" />
            <div className="t-h mb-4">{t('friends.joinRoom')}</div>
            <div className="flex gap-2">
              <Input className="flex-1" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder={t('friends.code')} onKeyDown={(e) => e.key === 'Enter' && code.length >= 4 && r.join(code)} />
              <Button variant="primary" disabled={code.length < 4} onClick={() => r.join(code)}>
                {t('friends.join')}
              </Button>
            </div>
          </Card>
        </div>
      </Page>
    );
  }

  // ---------- в комнате ----------
  const room = r.room;
  return (
    <Page wide>
      <PageHeader
        title={t('nav2.together')}
        subtitle={
          <span className="flex items-center gap-2">
            {t('friends.code')}: <span className="tabular font-mono text-[15px] font-semibold tracking-widest text-fg">{room.code}</span>
          </span>
        }
        actions={
          <>
            <Button icon={<UserPlus size={16} />} onClick={() => setInvite(true)}>
              {t('friends.invite')}
            </Button>
            <Button variant="ghost" icon={<LogOut size={16} />} onClick={() => r.leave()}>
              {t('friends.leave')}
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <SectionTitle>{t('friends.members', { n: room.members.length })}</SectionTitle>
            <div className="space-y-2">
              {room.members.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-[10px] bg-bg p-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg">{m.name.charAt(0).toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate font-medium">
                      {m.name}
                      {m.id === room.host && <Crown size={13} className="text-warning" />}
                      {m.id === r.you && <span className="t-small text-fg-3">({t('friends.you')})</span>}
                    </div>
                    <div className="t-small flex items-center gap-1 truncate text-fg-3">
                      {m.playing ? (
                        <>
                          <Gamepad2 size={12} className="shrink-0 text-success" />
                          <span className="truncate">{m.playing}</span>
                        </>
                      ) : (
                        t('common.games', { n: m.count })
                      )}
                    </div>
                  </div>
                  <Badge tone={m.ready ? 'success' : 'neutral'}>{m.ready ? t('friends.ready') : t('friends.notReady')}</Badge>
                </div>
              ))}
            </div>
            {room.members.length === 1 && <p className="t-small mt-3 text-fg-3">{t('friends.alone')}</p>}
            <Button className="mt-4 w-full" variant={me?.ready ? 'secondary' : 'primary'} icon={<Check size={16} />} onClick={() => r.ready(!me?.ready)}>
              {me?.ready ? t('friends.unsetReady') : t('friends.setReady')}
            </Button>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card className="p-6">
            {idle.length > 0 ? <CaseStrip ref={strip} idle={idle} highlight /> : <EmptyState icon={<Users size={26} />} title={t('friends.noCommon')} />}
            <div className="mt-5 flex flex-col items-center gap-2">
              <Button variant="primary" size="lg" icon={<Dices size={20} />} disabled={!isHost || !allReady || room.common.length === 0} onClick={() => r.startSpin()}>
                {t('friends.spin')}
              </Button>
              <span className="t-small text-fg-3">{!isHost ? t('friends.onlyHost') : !allReady ? t('friends.waitReady') : ''}</span>
            </div>
            {winner && (
              <div className="mt-6 flex items-center gap-4 rounded-[12px] border border-[var(--accent-line)] bg-accent-soft p-4">
                <div className="w-14 shrink-0">
                  <Cover game={winner} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="t-label !text-accent-2">{t('friends.result')}</div>
                  <div className="t-h truncate">{winner.name}</div>
                </div>
                <Button variant="primary" onClick={() => void useLibrary.getState().launch(winner.id)}>
                  {t('roulette.start')}
                </Button>
              </div>
            )}
          </Card>

          <section>
            <SectionTitle>{t('friends.common', { n: room.common.length })}</SectionTitle>
            {room.common.length === 0 ? (
              <Card className="p-5 text-fg-3">{t('friends.noCommon')}</Card>
            ) : (
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                {room.common.map((c) => {
                  const g = byKey.get(c.key);
                  return (
                    <div key={c.key} className="min-w-0">
                      {g ? <Cover game={g} /> : <div className="flex aspect-[2/3] items-end rounded-[10px] bg-hover p-3 font-semibold">{c.name}</div>}
                      <div className="mt-2 truncate text-sm font-medium">{c.name}</div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className="t-small text-fg-3">{t('friends.votes', { n: c.votes })}</span>
                        <IconButton label={t('friends.vote')} size="sm" active={myVote === c.key} onClick={() => r.vote(c.key)}>
                          <ThumbsUp size={15} className={cls(myVote === c.key && 'fill-current')} />
                        </IconButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      <Modal open={invite} onClose={() => setInvite(false)} title={t('friends.inviteTitle')} width={480}>
        <p className="mb-4 text-fg-2">{t('friends.inviteText')}</p>
        <div className="mb-4 flex items-center justify-center rounded-[12px] border border-line bg-bg py-6">
          <span className="font-mono text-[40px] font-bold tracking-[0.3em]">{room.code}</span>
        </div>
        <div className="flex gap-2">
          <Button className="flex-1" variant="primary" icon={<Copy size={16} />} onClick={() => copy(room.code)}>
            {t('friends.copyCode')}
          </Button>
          <Button className="flex-1" icon={<Copy size={16} />} onClick={() => copy(t('friends.inviteMessage', { code: room.code }))}>
            {t('friends.copyInvite')}
          </Button>
        </div>
      </Modal>
    </Page>
  );
}
