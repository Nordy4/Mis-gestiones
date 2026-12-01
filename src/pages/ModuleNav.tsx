import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { LayoutDashboard, Settings, X, type LucideIcon } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { IconButton } from '@/core/components/Button';
import { useSyncStatus } from '@/core/sync/hooks';
import { modules } from '@/modules/registry';

/** Logo "Órbita" (mismo dibujo que public/favicon.svg, con fondo morado oscuro). */
function Logo() {
  return (
    <svg viewBox="0 0 120 120" className="size-9 shrink-0" aria-hidden="true">
      <rect width="120" height="120" rx="28" fill="#1b1726" />
      <path d="M88 60 A28 28 0 1 1 74 35.75" fill="none" stroke="#9d7bf5" strokeWidth="9" strokeLinecap="round" />
      <circle cx="84" cy="44" r="7" fill="#9d7bf5" />
    </svg>
  );
}

function NavItem({
  to,
  end,
  icon: Icon,
  badge,
  onNavigate,
  children,
}: {
  to: string;
  end?: boolean;
  icon: LucideIcon;
  badge?: ReactNode;
  onNavigate?: () => void;
  children: ReactNode;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium lg:h-11 lg:text-sm ${
          isActive ? 'bg-accent/15 text-text' : 'text-[#c9c9d4] hover:bg-surface hover:text-text active:bg-surface-2'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={`size-5 shrink-0 ${isActive ? 'text-accent' : ''}`} />
          <span className="min-w-0 flex-1 truncate">{children}</span>
          {badge}
        </>
      )}
    </NavLink>
  );
}

/** Dato corto del módulo junto a su nombre (hook opcional `useBadge`). */
function Badge({ useBadge }: { useBadge: NonNullable<ModuleDefinition['useBadge']> }) {
  const badge = useBadge();
  if (!badge) return null;
  if (badge.tone === 'warning') {
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-xs text-amber-300">
        <span className="size-1.5 rounded-full bg-amber-300" />
        {badge.text}
      </span>
    );
  }
  return <span className="shrink-0 text-xs text-muted tabular-nums">{badge.text}</span>;
}

function SyncStatusLine() {
  const sync = useSyncStatus();
  const [dot, text] =
    sync.state === 'signed-out'
      ? ['bg-muted', 'Sin sincronizar']
      : sync.state === 'syncing'
        ? ['bg-accent', 'Sincronizando…']
        : sync.state === 'error'
          ? ['bg-danger', 'Error al sincronizar']
          : [
              'bg-emerald-400',
              sync.lastSyncAt
                ? `Sincronizado · ${new Date(sync.lastSyncAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
                : 'Pendiente de sincronizar',
            ];
  return (
    <p className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-3 text-xs text-muted">
      <span className={`size-2 shrink-0 rounded-full ${dot}`} />
      {text}
    </p>
  );
}

/**
 * Barra lateral: Panel, un enlace por módulo (orden del registry), Ajustes y estado de la
 * sincronización. Fija en escritorio y como cajón en el móvil (`onClose`).
 */
export function ModuleNav({ onClose }: { onClose?: () => void }) {
  return (
    <nav aria-label="Módulos" className="pt-safe flex h-full w-full flex-col gap-5 overflow-y-auto px-3.5 pb-5">
      <div className="mt-6 flex items-center gap-3 px-1.5">
        <Logo />
        <span className="font-display flex-1 text-xl font-bold tracking-tight">Mi Vida</span>
        {onClose && (
          <IconButton label="Cerrar menú" onClick={onClose} className="bg-surface-2 text-[#c9c9d4]">
            <X className="size-5" />
          </IconButton>
        )}
      </div>

      <NavItem to="/" end icon={LayoutDashboard} onNavigate={onClose}>
        Panel
      </NavItem>

      <div className="flex flex-col gap-0.5">
        <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Módulos</p>
        {modules.map((m) => (
          <NavItem
            key={m.id}
            to={`/${m.path}`}
            icon={m.icon}
            onNavigate={onClose}
            badge={m.useBadge ? <Badge useBadge={m.useBadge} /> : null}
          >
            {m.name}
          </NavItem>
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-1.5">
        <NavItem to="/ajustes" icon={Settings} onNavigate={onClose}>
          Ajustes
        </NavItem>
        <SyncStatusLine />
      </div>
    </nav>
  );
}
