/** Rutas absolutas del módulo Armario (mantener sincronizado con routes.tsx). */
export const armarioPaths = {
  home: '/armario',
  section: (id: string) => `/armario/seccion/${id}`,
  outfits: '/armario/outfits',
  newOutfit: '/armario/outfit/nuevo',
  outfit: (id: string) => `/armario/outfit/${id}`,
};
