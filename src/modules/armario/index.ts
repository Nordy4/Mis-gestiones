import { Shirt } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { armarioRoutes } from './routes';
import { armarioSchema } from './data/schema';
import { armarioData } from './data/backup';
import { ArmarioWidget } from './components/ArmarioWidget';

export const armarioModule: ModuleDefinition = {
  id: 'armario',
  name: 'Armario',
  description: 'Mi ropa por secciones y mis outfits',
  icon: Shirt,
  color: 'bg-accent/15 text-accent',
  path: 'armario',
  routes: armarioRoutes,
  widget: ArmarioWidget,
  data: {
    schema: armarioSchema,
    ...armarioData,
  },
};
