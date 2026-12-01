import { createContext, useContext } from 'react';

/**
 * Abre la barra lateral en el móvil (en escritorio siempre está visible). La provee
 * `pages/AppShell`; `Screen` la usa en el botón "Módulos" de la barra inferior.
 */
export const MenuContext = createContext<() => void>(() => {});

export const useOpenMenu = () => useContext(MenuContext);
