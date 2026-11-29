import type { RouteObject } from 'react-router';
import { ClosetScreen } from './screens/ClosetScreen';
import { SectionScreen } from './screens/SectionScreen';
import { OutfitsScreen } from './screens/OutfitsScreen';
import { OutfitEditorScreen } from './screens/OutfitEditorScreen';

/** Rutas (de navegación) relativas a /armario. Ver paths.ts. */
export const armarioRoutes: RouteObject[] = [
  { index: true, element: <ClosetScreen /> },
  { path: 'seccion/:id', element: <SectionScreen /> },
  { path: 'outfits', element: <OutfitsScreen /> },
  { path: 'outfit/nuevo', element: <OutfitEditorScreen /> },
  { path: 'outfit/:id', element: <OutfitEditorScreen /> },
];
