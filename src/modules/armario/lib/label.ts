import { formatMoney } from '@/core/lib/format';
import type { Garment } from '../data/types';

/** "Levi's · T. 32" (lo que haya de marca y talla) o '' si no tiene ninguna. */
export function garmentLabel(g: Pick<Garment, 'brand' | 'size'>): string {
  return [g.brand, g.size && `T. ${g.size}`].filter(Boolean).join(' · ');
}

/** "Levi's · T. 32 · 49,99 €" con todo lo que tenga la prenda. */
export function garmentDetails(g: Pick<Garment, 'brand' | 'size' | 'priceCents'>): string {
  return [garmentLabel(g), g.priceCents !== null ? formatMoney(g.priceCents) : ''].filter(Boolean).join(' · ');
}
