import { useEffect, useMemo, useState } from 'react';
import { Gamepad2, RefreshCw, Users } from 'lucide-react';
import { useT } from '@/i18n';
import { useSettings } from '@/store/settings';
import { go } from '@/store/router';
import { getFriends, getProfiles, type SteamProfile } from '@/lib/steam';
import { steamErrorText } from '@/lib/sync';
import { fmtAgo, cls } from '@/lib/format';
import { Page, PageHeader } from '@/ui/Page';
import { Button } from '@/ui/Button';
import { Card, EmptyState, Spinner } from '@/ui/Feedback';
import { SearchInput } from '@/ui/Controls';

type Friend = SteamProfile & { since: number };

/** Друзья из Steam (публичные данные через Steam Web API). Без вымышленных пользователей. */
export default function FriendsPage() {
  const { t, lang } = useT();
  const acc = useSettings((s) => s.accounts);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');

  const load = async () => {
    if (!acc.steamKey || !acc.steamId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await getFriends(acc.steamKey, acc.steamId);
      const profiles = await getProfiles(acc.steamKey, list.map((f) => f.steamid));
      const since = new Map(list.map((f) => [f.steamid, f.friend_since]));
      setFriends(profiles.map((p) => ({ ...p, since: since.get(p.steamid) ?? 0 })));
    } catch (e) {
      setError(steamErrorText(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => void load(), [acc.steamKey, acc.steamId]); // eslint-disable-line react-hooks/exhaustive-deps

  const sorted = useMemo(() => {
    const rank = (f: Friend) => (f.gameextrainfo ? 0 : (f.personastate ?? 0) > 0 ? 1 : 2);
    return (friends ?? [])
      .filter((f) => !q || f.personaname.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => rank(a) - rank(b) || a.personaname.localeCompare(b.personaname));
  }, [friends, q]);

  if (!acc.steamKey || !acc.steamId)
    return (
      <Page>
        <PageHeader title={t('friends.title')} subtitle={t('fr.subtitle')} />
        <Card>
          <EmptyState
            icon={<Users size={26} />}
            title={t('fr.needSteam')}
            text={t('fr.needSteamHint')}
            action={
              <>
                <Button variant="primary" onClick={() => go('settings', { section: 'platforms' })}>
                  {t('plat.connect')}
                </Button>
                <Button onClick={() => go('together')}>{t('nav2.together')}</Button>
              </>
            }
          />
        </Card>
      </Page>
    );

  return (
    <Page>
      <PageHeader
        title={t('friends.title')}
        subtitle={friends ? t('fr.count', { n: friends.length, online: friends.filter((f) => (f.personastate ?? 0) > 0).length }) : t('fr.subtitle')}
        actions={
          <>
            <SearchInput className="w-[240px]" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder={t('common.search')} />
            <Button icon={<RefreshCw size={16} />} loading={loading} onClick={load}>
              {t('common.retry')}
            </Button>
            <Button variant="primary" onClick={() => go('together')}>
              {t('nav2.together')}
            </Button>
          </>
        }
      />
      {error ? (
        <Card>
          <EmptyState icon={<Users size={26} />} title={error} />
        </Card>
      ) : !friends ? (
        <div className="flex h-40 items-center justify-center text-fg-3">
          <Spinner size={22} />
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((f) => {
            const online = (f.personastate ?? 0) > 0;
            return (
              <Card key={f.steamid} className="flex items-center gap-3 p-3">
                <div className="relative">
                  <img src={f.avatarfull} alt="" className={cls('h-11 w-11 rounded-[8px]', !online && !f.gameextrainfo && 'opacity-50 grayscale')} />
                  <span className={cls('absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-panel', f.gameextrainfo ? 'bg-success' : online ? 'bg-[#57cbde]' : 'bg-fg-3')} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{f.personaname}</div>
                  <div className={cls('t-small flex items-center gap-1 truncate', f.gameextrainfo ? 'text-success' : 'text-fg-3')}>
                    {f.gameextrainfo ? (
                      <>
                        <Gamepad2 size={12} className="shrink-0" />
                        <span className="truncate">{f.gameextrainfo}</span>
                      </>
                    ) : online ? (
                      t('fr.online')
                    ) : (
                      t('fr.offline')
                    )}
                  </div>
                </div>
                {f.since > 0 && <div className="t-small hidden shrink-0 text-fg-3 lg:block">{fmtAgo(f.since, lang)}</div>}
              </Card>
            );
          })}
        </div>
      )}
      <p className="t-small mt-4 text-fg-3">{t('fr.privacy')}</p>
    </Page>
  );
}
