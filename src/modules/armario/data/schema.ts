/** Tablas Dexie del módulo Armario (prefijo obligatorio `armario_`). */
export const armarioSchema = {
  armario_sections: 'id, order',
  armario_garments: 'id, sectionId',
  armario_outfits: 'id',
};
