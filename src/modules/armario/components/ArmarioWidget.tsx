import { Shirt } from 'lucide-react';
import { WidgetCard, WidgetStat } from '@/core/components/WidgetCard';
import { useGarments, useOutfits, useSections } from '../data/hooks';
import { armarioPaths } from '../paths';

/** Tarjeta del Panel: prendas, outfits y las secciones con más prendas. */
export function ArmarioWidget() {
  const garments = (useGarments() ?? []).filter((g) => !g.archivedAt);
  const outfits = (useOutfits() ?? []).filter((o) => !o.archivedAt);
  const sections = useSections() ?? [];
  const bySection = sections
    .map((s) => ({ s, count: garments.filter((g) => g.sectionId === s.id).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <WidgetCard icon={Shirt} title="Armario" to={armarioPaths.home}>
      <div className="flex gap-5 lg:gap-6">
        <WidgetStat value={garments.length} below="prendas" />
        <WidgetStat value={outfits.length} below="outfits" />
      </div>
      {bySection.length > 0 && (
        <div className="flex flex-wrap gap-1.5 lg:gap-2">
          {bySection.slice(0, 4).map(({ s, count }, i) => (
            <span
              key={s.id}
              className={`max-w-full truncate rounded-full bg-surface-2 px-2.5 py-1 text-xs lg:px-3 lg:py-1.5 lg:text-[13px] ${i === 3 ? 'hidden lg:inline' : ''}`}
            >
              {s.name} {count}
            </span>
          ))}
        </div>
      )}
    </WidgetCard>
  );
}
