/** Logo "Órbita" (mismo dibujo que public/favicon.svg, con fondo morado oscuro). */
export function AppLogo({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="120" height="120" rx="28" fill="#1b1726" />
      <path d="M88 60 A28 28 0 1 1 74 35.75" fill="none" stroke="#9d7bf5" strokeWidth="9" strokeLinecap="round" />
      <circle cx="84" cy="44" r="7" fill="#9d7bf5" />
    </svg>
  );
}
