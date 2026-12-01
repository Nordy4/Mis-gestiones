import type { ModuleDefinition } from '@/core/types';
import { gymModule } from './gym';
import { deudasModule } from './deudas';
import { trabajoModule } from './trabajo';
import { comprasModule } from './compras';
import { gastosModule } from './gastos';
import { rutasModule } from './rutas';
import { armarioModule } from './armario';

/**
 * Registro central de módulos. El orden del array es el de las tarjetas del Panel y el de la
 * barra lateral (lo más usado a diario primero: fichar y gym).
 *
 * Para añadir un módulo: crea src/modules/<id>/index.ts exportando un
 * ModuleDefinition y añádelo aquí. Ver CLAUDE.md → "Cómo añadir un módulo".
 */
export const modules: ModuleDefinition[] = [
  trabajoModule,
  gymModule,
  deudasModule,
  gastosModule,
  armarioModule,
  rutasModule,
  comprasModule,
];
