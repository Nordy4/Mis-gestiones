import { HandCoins } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { deudasRoutes } from './routes';
import { deudasSchema } from './data/schema';
import { deudasData } from './data/backup';
import { DeudasWidget, useDeudasBadge } from './components/DeudasWidget';

export const deudasModule: ModuleDefinition = {
  id: 'deudas',
  name: 'Deudas',
  description: 'Quién te debe dinero y cuánto',
  icon: HandCoins,
  color: 'bg-accent/15 text-accent',
  path: 'deudas',
  routes: deudasRoutes,
  widget: DeudasWidget,
  useBadge: useDeudasBadge,
  data: {
    schema: deudasSchema,
    ...deudasData,
  },
};
