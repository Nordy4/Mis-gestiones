import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { useOpenMenu } from './menu';
import { AppLogo } from './AppLogo';

interface ScreenProps {
  title: string;
  subtitle?: string;
  /** Ruta a la que vuelve el botón atrás. Si se omite, no se muestra (pantalla de inicio). */
  backTo?: string;
  /** Botones extra a la derecha de la cabecera. */
  actions?: ReactNode;
  /** Barra inferior (acciones principales y pestañas del módulo, al alcance del pulgar). */
  footer?: ReactNode;
  /** Pantalla ancha (Panel): sin el límite de max-w-xl y con el título grande. */
  wide?: boolean;
  children: ReactNode;
}

/** Logo de la app arriba a la izquierda: en el móvil abre la barra lateral (en escritorio ya se ve). */
function MenuButton({ large }: { large?: boolean }) {
  const openMenu = useOpenMenu();
  return (
    <button
      type="button"
      onClick={openMenu}
      aria-label="Abrir módulos"
      className="grid size-11 shrink-0 place-items-center rounded-xl active:bg-surface-2 lg:hidden"
    >
      <AppLogo className={large ? 'size-10' : 'size-9'} />
    </button>
  );
}

/**
 * Plantilla de pantalla: cabecera (con el logo que abre la barra lateral en el móvil) +
 * contenido con scroll + barra inferior flotante opcional.
 */
export function Screen({ title, subtitle, backTo, actions, footer, wide, children }: ScreenProps) {
  return (
    <div className={`mx-auto flex h-full w-full flex-col ${wide ? 'max-w-6xl' : 'max-w-xl'}`}>
      <header className="pt-safe sticky top-0 z-10 bg-bg">
        {wide ? (
          <div className="flex items-center gap-3 px-4 pt-6 pb-2 lg:px-10 lg:pt-8">
            <MenuButton large />
            <div className="min-w-0 flex-1">
              {subtitle && <p className="text-sm text-muted first-letter:uppercase">{subtitle}</p>}
              <h1 className="font-display truncate text-[26px] leading-tight font-semibold tracking-tight lg:mt-1 lg:text-[34px]">
                {title}
              </h1>
            </div>
            {actions && <div className="flex shrink-0 items-center">{actions}</div>}
          </div>
        ) : (
          <div className="flex h-16 items-center gap-1 px-2">
            <MenuButton />
            {backTo !== undefined ? (
              <Link
                to={backTo}
                aria-label="Volver"
                className="grid size-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface-2"
              >
                <ChevronLeft className="size-6" />
              </Link>
            ) : (
              <span className="w-2" />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-xl leading-tight font-semibold tracking-tight">{title}</h1>
              {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="flex shrink-0 items-center">{actions}</div>}
          </div>
        )}
      </header>

      <main className={`flex-1 overflow-y-auto py-4 ${wide ? 'px-3.5 lg:px-10 lg:pb-12' : 'px-4'}`}>{children}</main>

      {footer && (
        <footer className="pb-safe px-3 pt-2">
          <div className="panel rounded-3xl p-1.5 shadow-lg shadow-black/40">{footer}</div>
        </footer>
      )}
    </div>
  );
}
