import {
  Ban, Bike, Box, Boxes, Briefcase, Building, Camera, Car, Castle, ClipboardCheck, Cog, Coins, Compass, Cpu, Crosshair, DoorOpen, Eye, EyeOff,
  Fish, Flame, FlaskConical, Footprints, Fuel, Gauge, Gem, Gift, Hammer, Headphones, HeartPulse, Home, Landmark, Layers, Map, MapPin, Moon,
  Mountain, MousePointer, Package, PenLine, Pickaxe, Rabbit, Radar, Recycle, Rocket, Sailboat, ScrollText, Search, Shield, ShieldCheck, Shuffle,
  Skull, Snowflake, Sparkles, Sprout, Sun, Swords, Target, Tent, Timer, TrafficCone, TrainFront, TrendingUp, Triangle, Trophy, UserRound, Users,
  Wand, Wheat, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Ban, Bike, Box, Boxes, Briefcase, Building, Camera, Car, Castle, ClipboardCheck, Cog, Coins, Compass, Cpu, Crosshair, DoorOpen, Eye, EyeOff,
  Fish, Flame, FlaskConical, Footprints, Fuel, Gauge, Gem, Gift, Hammer, Headphones, HeartPulse, Home, Landmark, Layers, Map, MapPin, Moon,
  Mountain, MousePointer, Package, PenLine, Pickaxe, Rabbit, Radar, Recycle, Rocket, Sailboat, ScrollText, Search, Shield, ShieldCheck, Shuffle,
  Skull, Snowflake, Sparkles, Sprout, Sun, Swords, Target, Tent, Timer, TrafficCone, TrainFront, TrendingUp, Triangle, Trophy, UserRound, Users,
  Wand, Wheat, Wrench, Zap,
};

export function ChallengeIcon({ name, size = 18, className = '' }: { name: string; size?: number; className?: string }) {
  const I = ICONS[name] ?? Swords;
  return <I size={size} className={className} strokeWidth={1.9} aria-hidden />;
}
