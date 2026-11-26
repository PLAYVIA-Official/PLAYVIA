/** App mark: three cover cards with a roulette pointer. Uses the live accent colour. */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden>
      <rect width="1024" height="1024" rx="224" fill="var(--sidebar)" stroke="var(--line)" strokeWidth="24" />
      <rect x="128" y="300" width="232" height="348" rx="36" fill="var(--hover)" />
      <rect x="664" y="300" width="232" height="348" rx="36" fill="var(--hover)" />
      <rect x="372" y="236" width="280" height="420" rx="44" fill="var(--accent)" />
      <path d="M470 372 L582 446 L470 520 Z" fill="#F5F5F5" />
      <rect x="500" y="704" width="24" height="120" rx="12" fill="var(--accent-2)" />
      <path d="M512 690 L548 736 L476 736 Z" fill="var(--accent-2)" />
    </svg>
  );
}
