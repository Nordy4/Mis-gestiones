import { Shirt, Sparkles } from 'lucide-react';
import { BottomTabs } from '@/core/components/BottomTabs';
import { armarioPaths } from '../paths';

export function ArmarioTabs() {
  return (
    <BottomTabs
      label="Secciones del Armario"
      tabs={[
        { to: armarioPaths.home, label: 'Armario', icon: Shirt, end: true },
        { to: armarioPaths.outfits, label: 'Outfits', icon: Sparkles },
      ]}
    />
  );
}
