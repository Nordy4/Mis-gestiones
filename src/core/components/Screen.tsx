import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronLeft, Menu } from 'lucide-react';
import { useOpenMenu } from './menu';

interface ScreenProps {
  title: string;
  subtitle?: string;
  /** Ruta a la que vuelve el botón atrás. Si se omite, no se muestra (pantalla de inicio). */
  backTo?: string;
  /** Botones extra a la derecha de la cabecera. */
  actions?: ReactNode;
  /** Contenido de la barra inferior (acciones principales y pestañas, al alcance del pulgar). */
  footer?: ReactNode;
  /** true = la barra inferior solo se ve en el móvil (Panel/Ajustes ya están en la barra lateral). */
  footerMobileOnly?: boolean;
  /** Pantalla ancha (Panel): sin el límite de max-w-xl y con el título grande. */
  wide?: boolean;
  children: ReactNode;
}

/** Botón que abre la barra lateral en el móvil. Siempre a la izquierda de la barra inferior. */
function MenuButton() {
  const openMenu = useOpenMenu();
  return (
    <button
      type="button"
      onClick={openMenu}
      className="flex h-14 w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium text-muted active:bg-surface-2 lg:hidden"
    >
      <Menu className="size-6" />
      Módulos
    </button>
  );
}

/**
 * Plantilla de pantalla: cabecera + contenido con scroll + barra inferior flotante.
 * La barra lleva siempre "Módulos" (abre la barra lateral en el móvil) y luego el `footer`.
 */
export function Screen({ title, subtitle, backTo, actions, footer, footerMobileOnly, wide, children }: ScreenProps) {
  return (
    <div className={`mx-auto flex h-full w-full flex-col ${wide ? 'max-w-6xl' : 'max-w-xl'}`}>
      <header className="pt-safe sticky top-0 z-10 bg-bg">
        {wide ? (
          <div className="flex items-end gap-3 px-5 pt-7 pb-2 lg:px-10 lg:pt-8">
            <div className="min-w-0 flex-1">
              {subtitle && <p className="text-sm text-muted first-letter:uppercase">{subtitle}</p>}
              <h1 className="font-display mt-1 truncate text-[28px] leading-tight font-semibold tracking-tight lg:text-[34px]">
                {title}
              </h1>
            </div>
            {actions && <div className="flex shrink-0 items-center">{actions}</div>}
          </div>
        ) : (
          <div className="flex h-16 items-center gap-1 px-2">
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

      <footer className={`pb-safe px-3 pt-2 ${!footer || footerMobileOnly ? 'lg:hidden' : ''}`}>
        <div
          className={`panel flex items-end gap-1 rounded-3xl p-1.5 shadow-lg shadow-black/40 ${footer ? '' : 'w-fit'} ${
            wide ? 'mx-auto max-w-xl' : ''
          }`}
        >
          <MenuButton />
          {footer && <div className="min-w-0 flex-1">{footer}</div>}
        </div>
      </footer>
    </div>
  );
}
