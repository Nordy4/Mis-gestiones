import { ShoppingBag } from 'lucide-react';
import { WidgetCard, WidgetEmpty } from '@/core/components/WidgetCard';
import { safeHttpUrl } from '@/core/lib/links';
import { useProducts } from '../data/hooks';

/** Tarjeta del Panel: cuántos productos hay guardados y los últimos con su foto. */
export function ComprasWidget() {
  const products = useProducts();
  const list = [...(products ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <WidgetCard icon={ShoppingBag} title="Compras" to="/compras">
      <span className="text-xs text-muted lg:text-[13px]">
        {list.length} guardado{list.length === 1 ? '' : 's'}
      </span>
      {products && list.length === 0 ? (
        <WidgetEmpty>Comparte un enlace desde cualquier tienda para guardarlo.</WidgetEmpty>
      ) : (
        <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-2.5">
          {list.slice(0, 3).map((p, i) => {
            const href = safeHttpUrl(p.url);
            const image = safeHttpUrl(p.imageUrl);
            return (
              <li key={p.id} className={`min-w-0 ${i === 2 ? 'hidden lg:block' : ''}`}>
                <a href={href ?? undefined} target="_blank" rel="noopener noreferrer" className="flex flex-col gap-1">
                  <span className="grid aspect-square place-items-center overflow-hidden rounded-[10px] bg-[#f4f4f6] text-[#6b6b78] lg:rounded-xl">
                    {image ? (
                      <img src={image} alt="" loading="lazy" className="size-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <ShoppingBag className="size-6" />
                    )}
                  </span>
                  <span className="truncate text-[11px] lg:text-xs">{p.title || p.site}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
}
