import { Briefcase } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { trabajoRoutes } from './routes';
import { trabajoSchema } from './data/schema';
import { trabajoData } from './data/backup';
import { TrabajoWidget, useTrabajoBadge } from './components/TrabajoWidget';

export const trabajoModule: ModuleDefinition = {
  id: 'trabajo',
  name: 'Trabajo',
  description: 'Fichar entrada y salida, horas por día',
  icon: Briefcase,
  color: 'bg-accent/15 text-accent',
  path: 'trabajo',
  routes: trabajoRoutes,
  widget: TrabajoWidget,
  useBadge: useTrabajoBadge,
  data: {
    schema: trabajoSchema,
    ...trabajoData,
  },
};
