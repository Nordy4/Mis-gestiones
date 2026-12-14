import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight, type LucideIcon } from 'lucide-react';

/** Controles dentro de la tarjeta: posicionados para quedar por encima del enlace que la cubre. */
const INTERACTIVE_ON_TOP =
  '[&_:is(a,button,input,select,textarea,label,summary):not([data-card-link])]:relative';

/**
 * Tarjeta de un módulo en el Panel: icono, título y "Abrir ›" + el contenido del módulo.
 * En el móvil van dos por fila (compactas); en escritorio, en rejilla más amplia.
 */
export function WidgetCard({
  icon: Icon,
  title,
  to,
  wide,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** Pantalla principal del módulo. */
  to: string;
  /** En escritorio ocupa dos columnas (tarjeta destacada, p. ej. Trabajo). */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`card relative flex min-w-0 flex-col gap-3 rounded-[18px] p-3.5 transition-colors lg:gap-4 lg:rounded-[20px] lg:p-5 ${wide ? 'lg:col-span-2' : ''} has-[>a[data-card-link]:hover]:border-[#33333f] has-[>a[data-card-link]:active]:bg-surface-2 ${INTERACTIVE_ON_TOP}`}
    >
      {/*
        Enlace que cubre toda la tarjeta: tocar en cualquier sitio abre el módulo. Va posicionado y
        sin z-index, así que queda por encima del contenido normal; los controles propios del widget
        (botones, enlaces, campos) se suben encima con `INTERACTIVE_ON_TOP` y siguen funcionando.
        Para lectores de pantalla y teclado ya está el enlace "Abrir" de la cabecera.
      */}
      <Link to={to} data-card-link tabIndex={-1} aria-hidden="true" className="absolute inset-0 rounded-[inherit]" />
      <div className="-my-1.5 -mr-2 flex items-center gap-1.5 lg:gap-3">
        <span className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-accent/15 text-accent lg:size-9 lg:rounded-[10px]">
          <Icon className="size-[18px] lg:size-5" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold lg:text-[15px]">{title}</h2>
        <Link
          to={to}
          aria-label={`Abrir ${title}`}
          className="flex h-11 w-7 shrink-0 items-center justify-center gap-0.5 rounded-xl text-[13px] text-muted hover:text-text active:bg-surface-2 lg:w-auto lg:px-2"
        >
          <span className="hidden lg:inline">Abrir</span>
          <ChevronRight className="size-4" />
        </Link>
      </div>
      {children}
    </section>
  );
}

/** Cifra destacada con su etiqueta encima (o debajo con `below`). */
export function WidgetStat({ label, value, below, className = '' }: { label?: string; value: ReactNode; below?: ReactNode; className?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {label && <span className="text-xs text-muted lg:text-[13px]">{label}</span>}
      <span className={`num truncate text-2xl font-semibold lg:text-[32px] lg:leading-tight ${className}`}>{value}</span>
      {below && <span className="text-xs text-muted lg:text-[13px]">{below}</span>}
    </div>
  );
}

/** Lista de filas separadas por líneas (nombre a la izquierda, dato a la derecha). */
export function WidgetRows({ rows }: { rows: { key: string; label: ReactNode; value: ReactNode }[] }) {
  return (
    <ul>
      {rows.map((r) => (
        <li
          key={r.key}
          className="flex min-w-0 items-center justify-between gap-2 border-t border-[#23232d] py-[7px] text-[13px] lg:py-2.5 lg:text-sm"
        >
          <span className="min-w-0 truncate">{r.label}</span>
          <span className="shrink-0 text-muted">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Texto cuando el módulo aún no tiene datos. */
export function WidgetEmpty({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted">{children}</p>;
}
