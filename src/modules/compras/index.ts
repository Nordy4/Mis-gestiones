import { ShoppingBag } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { comprasRoutes } from './routes';
import { comprasSchema } from './data/schema';
import { comprasData } from './data/backup';
import { ComprasWidget } from './components/ComprasWidget';

export const comprasModule: ModuleDefinition = {
  id: 'compras',
  name: 'Compras',
  description: 'Productos guardados para más adelante',
  icon: ShoppingBag,
  color: 'bg-accent/15 text-accent',
  path: 'compras',
  routes: comprasRoutes,
  widget: ComprasWidget,
  // Destino por defecto de lo que compartes desde otras apps (Android → Compartir → Mi Vida).
  shareTarget: { path: '' },
  data: {
    schema: comprasSchema,
    ...comprasData,
  },
};
