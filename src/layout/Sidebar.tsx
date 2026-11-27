import {
  BarChart3,
  CircleDashed,
  Clock3,
  Dices,
  Download,
  FolderHeart,
  Gift,
  Globe,
  Heart,
  History,
  House,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Star,
  Swords,
  Trophy,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useT, type TKey } from '@/i18n';
import { useRouter } from '@/store/router';
import { useSettings, type RouteName } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { levelOf, useProgress, xpOf } from '@/store/progress';
import { useUi } from '@/store/ui';
import { cls } from '@/lib/format';
import { fileSrc } from '@/lib/api';
import { sound } from '@/lib/sound';
import { Tooltip } from '@/ui/Overlays';
import { useApp } from '@/store/app';

type Item = { id: RouteName; icon: LucideIcon; key: TKey };
const GROUPS: { key: TKey; items: Item[] }[] = [
  {
    key: 'nav2.groupMain',
    items: [
      { id: 'home', icon: House, key: 'nav.home' },
      { id: 'library', icon: Library, key: 'nav2.library' },
      { id: 'installed', icon: Download, key: 'nav2.installed' },
      { id: 'uninstalled', icon: CircleDashed, key: 'nav2.uninstalled' },
      { id: 'catalog', icon: Globe, key: 'nav2.catalog' },
      { id: 'favorites', icon: Star, key: 'nav.favorites' },
      { id: 'wishlist', icon: Heart, key: 'nav2.wishlist' },
      { id: 'collections', icon: FolderHeart, key: 'nav2.collections' },
      { id: 'roulette', icon: Dices, key: 'nav.roulette' },
    ],
  },
  {
    key: 'nav2.groupSocial',
    items: [
      { id: 'friends', icon: Users, key: 'nav.friends' },
      { id: 'together', icon: UsersRound, key: 'nav2.together' },
      { id: 'challenges', icon: Swords, key: 'nav.challenges' },
    ],
  },
  {
    key: 'nav2.groupActivity',
    items: [
      { id: 'stats', icon: BarChart3, key: 'nav.stats' },
      { id: 'sessions', icon: Clock3, key: 'nav2.sessions' },
      { id: 'achievements', icon: Trophy, key: 'nav.achievements' },
      { id: 'wrapped', icon: Gift, key: 'nav.wrapped' },
      { id: 'history', icon: History, key: 'nav.history' },
    ],
  },
  {
    key: 'nav2.groupSystem',
    items: [
      { id: 'profile', icon: UserRound, key: 'nav.profile' },
      { id: 'settings', icon: Settings, key: 'nav.settings' },
    ],
  },
];

const ACTIVE_ALIAS: Partial<Record<RouteName, RouteName>> = {
  game: 'library',
  catalogGame: 'catalog',
  gameAchievements: 'achievements',
  platforms: 'settings',
  about: 'settings',
};

export function Avatar({ size = 32, className = '' }: { size?: number; className?: string }) {
  const { avatarPath, name } = useProfile();
  const { t } = useT();
  const src = fileSrc(avatarPath);
  const letter = (name || t('profile.defaultName')).trim().charAt(0).toUpperCase();
  return src ? (
    <img src={src} alt="" className={cls('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <div className={cls('flex shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-accent-fg', className)} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {letter}
    </div>
  );
}

export function Sidebar() {
  const { t } = useT();
  const route = useRouter((s) => s.route.name);
  const go = useRouter((s) => s.go);
  const collapsed = useSettings((s) => s.sidebarCollapsed);
  const set = useSettings((s) => s.set);
  const name = useProfile((s) => s.name);
  const xp = useProgress((s) => xpOf(s.challenges));
  const version = useApp((s) => s.version);
  const activeId = ACTIVE_ALIAS[route] ?? route;

  const button = (key: string, Icon: LucideIcon, label: string, active: boolean, onClick: () => void, accent?: boolean) => {
    const btn = (
      <button
        key={key}
        onClick={() => {
          sound.play('click');
          onClick();
        }}
        aria-current={active ? 'page' : undefined}
        className={cls(
          'ease group relative flex h-9 w-full items-center gap-3 rounded-[8px] text-[13.5px] font-medium transition-colors',
          collapsed ? 'justify-center px-0' : 'px-3',
          active ? 'bg-hover text-fg' : accent ? 'text-accent-2 hover:bg-accent-soft' : 'text-fg-2 hover:bg-hover/60 hover:text-fg',
        )}
      >
        {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent" />}
        <Icon size={18} strokeWidth={active ? 2.2 : 1.9} className={cls('shrink-0', active && 'text-accent-2')} />
        {!collapsed && <span className="truncate">{label}</span>}
      </button>
    );
    return collapsed ? (
      <Tooltip key={key} text={label} side="right">
        {btn}
      </Tooltip>
    ) : (
      btn
    );
  };

  return (
    <aside className="ease flex h-full shrink-0 flex-col border-r border-line bg-sidebar transition-[width]" style={{ width: collapsed ? 'var(--sidebar-w-collapsed)' : 'var(--sidebar-w)' }}>
      <nav className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 pt-2 pb-3">
        {GROUPS.map((g, gi) => (
          <div key={g.key} className={cls(gi > 0 && 'mt-3')}>
            {collapsed ? gi > 0 && <div className="mx-2 mb-3 h-px bg-line" /> : <div className="t-label mb-1 px-3 pt-1">{t(g.key)}</div>}
            <div className="flex flex-col gap-0.5">{g.items.map((it) => button(it.id, it.icon, t(it.key), activeId === it.id, () => go(it.id)))}</div>
          </div>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        {button('donate', Heart, t('donate.cta'), false, () => useUi.getState().setDonateOpen(true), true)}
        <button
          onClick={() => go('profile')}
          className={cls('ease mt-1 flex w-full items-center gap-3 rounded-[8px] p-1.5 text-left transition-colors hover:bg-hover', route === 'profile' && 'bg-hover', collapsed && 'justify-center')}
        >
          <Avatar size={30} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{name || t('profile.defaultName')}</div>
              <div className="t-small truncate text-fg-3">{t('profile.level', { n: levelOf(xp) })}</div>
            </div>
          )}
        </button>
        <div className={cls('mt-1.5 flex items-center', collapsed ? 'justify-center' : 'justify-between pl-1.5')}>
          {!collapsed && <span className="t-small text-fg-3">{t('nav.version', { v: version })}</span>}
          <button
            onClick={() => set({ sidebarCollapsed: !collapsed })}
            aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
            title={collapsed ? t('nav.expand') : t('nav.collapse')}
            className="flex h-8 w-8 items-center justify-center rounded-[8px] text-fg-3 hover:bg-hover hover:text-fg"
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
