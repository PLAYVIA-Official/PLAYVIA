import {
  siSteam,
  siEpicgames,
  siUbisoft,
  siEa,
  siBattledotnet,
  siRockstargames,
  siGogdotcom,
  siRiotgames,
  siRoblox,
} from 'simple-icons';
import {
  Ban,
  Brush,
  CalendarCheck,
  CalendarDays,
  Compass,
  Crown,
  Dices,
  Disc3,
  Flame,
  FolderHeart,
  FolderOpen,
  Gamepad2,
  Gem,
  Heart,
  HelpCircle,
  Hourglass,
  Layers,
  Library,
  Moon,
  MousePointerClick,
  PackageX,
  RefreshCcw,
  Rocket,
  Share2,
  Shield,
  ShieldHalf,
  Shovel,
  Star,
  Sunrise,
  Swords,
  Target,
  Timer,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { PlatformId } from '@/lib/types';

/** Official brand marks (Simple Icons, CC0). Platforms without a published mark use a neutral glyph. */
const BRAND: Partial<Record<PlatformId, { path: string; hex: string }>> = {
  steam: siSteam,
  epic: siEpicgames,
  ubisoft: siUbisoft,
  ea: siEa,
  battlenet: siBattledotnet,
  rockstar: siRockstargames,
  gog: siGogdotcom,
  riot: siRiotgames,
  roblox: siRoblox,
};

const FALLBACK: Record<string, LucideIcon> = { xbox: Gamepad2, wargaming: ShieldHalf, manual: FolderOpen };

export function PlatformIcon({ id, size = 16, className = '', color }: { id: PlatformId; size?: number; className?: string; color?: boolean }) {
  const b = BRAND[id];
  if (b) {
    const fill = color && !['000000', '313131'].includes(b.hex) ? `#${b.hex}` : 'currentColor';
    return (
      <svg role="img" viewBox="0 0 24 24" width={size} height={size} className={className} fill={fill} aria-hidden>
        <path d={b.path} />
      </svg>
    );
  }
  const I = FALLBACK[id] ?? Gamepad2;
  return <I size={size} className={className} strokeWidth={2} aria-hidden />;
}

const ACH_ICONS: Record<string, LucideIcon> = {
  Ban,
  Brush,
  CalendarCheck,
  CalendarDays,
  Compass,
  Crown,
  Dices,
  Disc3,
  Flame,
  FolderHeart,
  Gem,
  Heart,
  HelpCircle,
  Hourglass,
  Layers,
  Library,
  Moon,
  MousePointerClick,
  PackageX,
  RefreshCcw,
  Rocket,
  Share2,
  Shield,
  Shovel,
  Star,
  Sunrise,
  Swords,
  Target,
  Timer,
  Trophy,
  Users,
  Zap,
};

export function AchIcon({ name, size = 20, className = '' }: { name: string; size?: number; className?: string }) {
  const I = ACH_ICONS[name] ?? Trophy;
  return <I size={size} className={className} strokeWidth={1.9} aria-hidden />;
}
