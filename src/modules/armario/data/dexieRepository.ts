import { db } from '@/core/db/db';
import { newId, nowIso } from '@/core/lib/ids';
import type { ArmarioRepository } from './repository';
import type { ClosetSection, Garment, GarmentInput, Outfit, OutfitInput } from './types';

const sections = () => db.table<ClosetSection, string>('armario_sections');
const garments = () => db.table<Garment, string>('armario_garments');
const outfits = () => db.table<Outfit, string>('armario_outfits');

/** Secciones con las que empieza el armario (se pueden cambiar). */
export const DEFAULT_SECTIONS = [
  'Camisetas',
  'Camisas',
  'Jerseys',
  'Sudaderas',
  'Chaquetas y abrigos',
  'Tejanos',
  'Pantalones de vestir',
  'Pantalones cortos',
  'Calzado',
  'Accesorios',
];

const cleanName = (name: string, max = 60) => name.trim().replace(/\s+/g, ' ').slice(0, max);

/** Precio válido en céntimos (entero ≥ 0, tope 1 M €) o null. */
export function cleanPrice(cents: unknown): number | null {
  return typeof cents === 'number' && Number.isFinite(cents) && cents >= 0 ? Math.min(Math.round(cents), 100_000_000) : null;
}

function cleanGarment(input: GarmentInput): GarmentInput {
  if (!input.sectionId) throw new Error('Elige una sección');
  return {
    sectionId: input.sectionId,
    photoId: input.photoId,
    brand: cleanName(input.brand),
    size: cleanName(input.size, 20),
    priceCents: cleanPrice(input.priceCents),
  };
}

/** Prendas guardadas antes de marca/talla/precio: completa los campos que faltan. */
const withDefaults = (g: Garment): Garment => ({
  ...g,
  brand: g.brand ?? '',
  size: g.size ?? '',
  priceCents: g.priceCents ?? null,
});

function cleanOutfit(input: OutfitInput): OutfitInput {
  const name = cleanName(input.name);
  if (!name) throw new Error('Ponle un nombre al outfit');
  const ids = [...new Set(input.garmentIds)];
  if (ids.length === 0) throw new Error('Elige al menos una prenda');
  return { name, garmentIds: ids };
}

async function activeSections() {
  const list = await sections()
    .filter((s) => !s.archivedAt)
    .toArray();
  return list.sort((a, b) => a.order - b.order);
}

export const dexieArmarioRepository: ArmarioRepository = {
  listSections: activeSections,

  async addSection(name) {
    const n = cleanName(name);
    if (!n) throw new Error('Ponle un nombre a la sección');
    const all = await sections().toArray();
    const now = nowIso();
    const s: ClosetSection = {
      id: newId(),
      name: n,
      order: all.reduce((m, x) => Math.max(m, x.order), -1) + 1,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await sections().add(s);
    return s;
  },

  async renameSection(id, name) {
    const n = cleanName(name);
    if (!n) throw new Error('Ponle un nombre a la sección');
    await sections().update(id, { name: n, updatedAt: nowIso() });
  },

  async moveSection(id, dir) {
    await db.transaction('rw', sections(), async () => {
      const list = await activeSections();
      const i = list.findIndex((s) => s.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return;
      const now = nowIso();
      await sections().update(list[i].id, { order: list[j].order, updatedAt: now });
      await sections().update(list[j].id, { order: list[i].order, updatedAt: now });
    });
  },

  async archiveSection(id) {
    const used = await garments()
      .where('sectionId')
      .equals(id)
      .filter((g) => !g.archivedAt)
      .count();
    if (used > 0) throw new Error('Mueve o borra antes las prendas de esta sección');
    const now = nowIso();
    await sections().update(id, { archivedAt: now, updatedAt: now });
  },

  async listGarments() {
    const list = await garments()
      .filter((g) => !g.archivedAt)
      .toArray();
    return list.map(withDefaults).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async garmentsById() {
    return new Map((await garments().toArray()).map((g) => [g.id, withDefaults(g)]));
  },

  async addGarment(input) {
    const now = nowIso();
    const g: Garment = { id: newId(), ...cleanGarment(input), archivedAt: null, createdAt: now, updatedAt: now };
    await garments().add(g);
    return g;
  },

  async updateGarment(id, input) {
    await garments().update(id, { ...cleanGarment(input), updatedAt: nowIso() });
  },

  async archiveGarment(id) {
    const now = nowIso();
    await garments().update(id, { archivedAt: now, updatedAt: now });
  },

  async listOutfits() {
    const list = await outfits()
      .filter((o) => !o.archivedAt)
      .toArray();
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getOutfit: (id) => outfits().get(id),

  async addOutfit(input) {
    const now = nowIso();
    const o: Outfit = { id: newId(), ...cleanOutfit(input), archivedAt: null, createdAt: now, updatedAt: now };
    await outfits().add(o);
    return o;
  },

  async updateOutfit(id, input) {
    await outfits().update(id, { ...cleanOutfit(input), updatedAt: nowIso() });
  },

  async archiveOutfit(id) {
    const now = nowIso();
    await outfits().update(id, { archivedAt: now, updatedAt: now });
  },

  async seed() {
    if ((await sections().count()) > 0) return;
    const now = nowIso();
    // Ids fijos: si el módulo aparece a la vez en dos dispositivos ya sincronizados, cada uno
    // siembra las mismas filas en vez de duplicar las secciones.
    const slug = (s: string) =>
      s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await sections().bulkPut(
      DEFAULT_SECTIONS.map((name, order) => ({
        id: `seccion-${slug(name)}`,
        name,
        order,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      })),
    );
  },

  async exportAll() {
    return { sections: await sections().toArray(), garments: await garments().toArray(), outfits: await outfits().toArray() };
  },

  async importAll(data) {
    await db.transaction('rw', [sections(), garments(), outfits()], async () => {
      await Promise.all([sections().clear(), garments().clear(), outfits().clear()]);
      await sections().bulkAdd(data.sections);
      await garments().bulkAdd(data.garments);
      await outfits().bulkAdd(data.outfits);
    });
  },
};
