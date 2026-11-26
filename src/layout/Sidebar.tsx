import {
  BarChart3,
  Dices,
  Gift,
  History,
  House,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Star,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useT, type TKey } from '@/i18n';
import { useRouter } from '@/store/router';
import { useSettings, type RouteName } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { levelOf, useProgress, xpOf } from '@/store/progress';
import { cls } from '@/lib/format';
import { fileSrc } from '@/lib/api';
import { sound } from '@/lib/sound';
import { Tooltip } from '@/ui/Overlays';
import { useApp } from '@/store/app';

const NAV: { id: RouteName; icon: LucideIcon; key: TKey }[] = [
  { id: 'home', icon: House, key: 'nav.home' },
  { id: 'library', icon: Library, key: 'nav.library' },
  { id: 'roulette', icon: Dices, key: 'nav.roulette' },
  { id: 'friends', icon: Users, key: 'nav.friends' },
  { id: 'favorites', icon: Star, key: 'nav.favorites' },
  { id: 'challenges', icon: Swords, key: 'nav.challenges' },
  { id: 'stats', icon: BarChart3, key: 'nav.stats' },
  { id: 'wrapped', icon: Gift, key: 'nav.wrapped' },
  { id: 'history', icon: History, key: 'nav.history' },
  { id: 'achievements', icon: Trophy, key: 'nav.achievements' },
];

export function Avatar({ size = 32, className = '' }: { size?: number; className?: string }) {
  const { avatarPath, name } = useProfile();
  const { t } = useT();
  const src = fileSrc(avatarPath);
  const letter = (name || t('profile.defaultName')).trim().charAt(0).toUpperCase();
  return src ? (
    <img src={src} alt="" className={cls('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <div
      className={cls('flex shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-accent-fg', className)}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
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

  const item = (id: RouteName, Icon: LucideIcon, label: string) => {
    const active = route === id || (id === 'library' && route === 'game');
    const btn = (
      <button
        key={id}
        onClick={() => {
          sound.play('click');
          go(id);
        }}
        aria-current={active ? 'page' : undefined}
        className={cls(
          'ease group relative flex h-10 w-full items-center gap-3 rounded-[8px] text-sm font-medium transition-colors',
          collapsed ? 'justify-center px-0' : 'px-3',
          active ? 'bg-hover text-fg' : 'text-fg-2 hover:bg-hover/60 hover:text-fg',
        )}
      >
        {active && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-accent" />}
        <Icon size={19} strokeWidth={active ? 2.2 : 1.9} className={cls('shrink-0', active && 'text-accent-2')} />
        {!collapsed && <span className="truncate">{label}</span>}
      </button>
    );
    return collapsed ? (
      <Tooltip key={id} text={label} side="right">
        {btn}
      </Tooltip>
    ) : (
      btn
    );
  };

  return (
    <aside
      className="ease flex h-full shrink-0 flex-col border-r border-line bg-sidebar transition-[width]"
      style={{ width: collapsed ? 'var(--sidebar-w-collapsed)' : 'var(--sidebar-w)' }}
    >
      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden p-3">
        {NAV.map((n) => item(n.id, n.icon, t(n.key)))}
        <div className="my-2 h-px bg-line" />
        {item('settings', Settings, t('nav.settings'))}
      </nav>
      <div className="border-t border-line p-3">
        <button
          onClick={() => go('profile')}
          className={cls(
            'ease flex w-full items-center gap-3 rounded-[8px] p-1.5 text-left transition-colors hover:bg-hover',
            route === 'profile' && 'bg-hover',
            collapsed && 'justify-center',
          )}
        >
          <Avatar size={32} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{name || t('profile.defaultName')}</div>
              <div className="t-small truncate text-fg-3">{t('profile.level', { n: levelOf(xp) })}</div>
            </div>
          )}
        </button>
        <div className={cls('mt-2 flex items-center', collapsed ? 'justify-center' : 'justify-between pl-1.5')}>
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
