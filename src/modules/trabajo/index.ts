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
  notifications: [
    {
      id: 'trabajo',
      label: 'Fichar entrada y salida',
      description:
        'Aviso al empezar y al acabar la jornada (9:00 y 19:00; viernes 15:00) con un botón para fichar. Mientras estás dentro, la misma notificación sirve para fichar la salida.',
    },
  ],
  data: {
    schema: trabajoSchema,
    ...trabajoData,
  },
};
