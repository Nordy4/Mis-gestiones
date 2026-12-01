import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { MenuContext } from '@/core/components/menu';
import { ModuleNav } from './ModuleNav';

/**
 * Marco de toda la app: barra lateral con los módulos (fija en escritorio, `lg`) y, en el
 * móvil, la misma barra como cajón que se abre con "Módulos" en la barra inferior de `Screen`.
 */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeMenu();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, closeMenu]);

  return (
    <MenuContext value={openMenu}>
      <div className="flex h-full">
        <aside className="hidden w-64 shrink-0 border-r border-[#1e1e27] bg-[#101015] lg:flex">
          <ModuleNav />
        </aside>
        <div className="h-full min-w-0 flex-1">
          <Outlet />
        </div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Módulos">
          <div className="absolute inset-0 bg-black/65" onClick={closeMenu} />
          <aside className="absolute inset-y-0 left-0 flex w-[308px] max-w-[85vw] rounded-r-[28px] border-r border-border bg-[#111117] shadow-2xl shadow-black/60">
            <ModuleNav onClose={closeMenu} />
          </aside>
        </div>
      )}
    </MenuContext>
  );
}
