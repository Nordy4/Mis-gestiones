import { LayoutDashboard, Settings } from 'lucide-react';
import { BottomTabs } from '@/core/components/BottomTabs';

/** Pestañas de la barra inferior del Panel y Ajustes (en el móvil, junto a "Módulos"). */
export function HubTabs() {
  return (
    <BottomTabs
      label="Navegación"
      tabs={[
        { to: '/', label: 'Panel', icon: LayoutDashboard, end: true },
        { to: '/ajustes', label: 'Ajustes', icon: Settings },
      ]}
    />
  );
}
