/** Официальный логотип приложения (assets/logo-windows.png → public/logo.png). Не изменяется. */
export function Logo({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src={size <= 64 ? '/logo-64.png' : '/logo.png'}
      width={size}
      height={size}
      alt="Playvia"
      draggable={false}
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
