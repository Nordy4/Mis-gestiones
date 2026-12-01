import { Link } from 'react-router';
import { Route, Sparkles } from 'lucide-react';
import { WidgetCard, WidgetEmpty, WidgetRows, WidgetStat } from '@/core/components/WidgetCard';
import { formatDateShort, todayKey } from '@/core/lib/format';
import { useRoutes } from '../data/hooks';
import { rutasPaths } from '../paths';

/** Tarjeta del Panel: número de rutas, las dos últimas y "Ruta con IA". */
export function RutasWidget() {
  const routes = useRoutes();
  const list = (routes ?? []).filter((r) => !r.archivedAt);
  const latest = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 2);

  return (
    <WidgetCard icon={Route} title="Rutas" to={rutasPaths.list}>
      <WidgetStat value={list.length} below={list.length === 1 ? 'ruta guardada' : 'rutas guardadas'} />
      {routes && list.length === 0 ? (
        <WidgetEmpty>Aún no hay rutas.</WidgetEmpty>
      ) : (
        <WidgetRows
          rows={latest.map((r) => ({
            key: r.id,
            label: r.name,
            value: formatDateShort(todayKey(new Date(r.createdAt))),
          }))}
        />
      )}
      <Link
        to={rutasPaths.ai}
        className="mt-auto flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#3a3050] bg-accent/10 text-[13px] font-medium text-[#d4c6fc] active:bg-accent/20 lg:text-sm"
      >
        <Sparkles className="size-4" /> Ruta con IA
      </Link>
    </WidgetCard>
  );
}
