import { Repeat } from 'lucide-react';
import { WidgetCard, WidgetEmpty, WidgetRows, WidgetStat } from '@/core/components/WidgetCard';
import { formatDateShort, formatMoney, todayKey } from '@/core/lib/format';
import { useExpenses } from '../data/hooks';
import { monthlyCents, nextCharge, yearlyCents } from '../lib/period';
import { gastosPaths } from '../paths';

/** Tarjeta del Panel: coste al mes (y al año) y los tres próximos cargos. */
export function GastosWidget() {
  const expenses = useExpenses();
  const today = todayKey();
  const list = expenses ?? [];
  const perMonth = Math.round(list.reduce((sum, e) => sum + monthlyCents(e), 0));
  const perYear = list.reduce((sum, e) => sum + yearlyCents(e), 0);
  const upcoming = list
    .map((e) => ({ e, next: nextCharge(e, today) }))
    .sort((a, b) => a.next.localeCompare(b.next) || a.e.name.localeCompare(b.e.name))
    .slice(0, 3);

  return (
    <WidgetCard icon={Repeat} title="Gastos fijos" to={gastosPaths.list}>
      <WidgetStat
        label="Al mes"
        value={formatMoney(perMonth)}
        below={<span className="hidden lg:inline">{formatMoney(perYear)} al año</span>}
      />
      {expenses && list.length === 0 ? (
        <WidgetEmpty>Sin gastos fijos.</WidgetEmpty>
      ) : (
        <WidgetRows
          rows={upcoming.map(({ e, next }) => ({
            key: e.id,
            label: e.name,
            value: (
              <>
                <span className={next === today ? 'text-amber-300' : ''}>{next === today ? 'hoy' : formatDateShort(next)}</span>
                <span className="num hidden text-text lg:inline"> · {formatMoney(e.amountCents)}</span>
              </>
            ),
          }))}
        />
      )}
    </WidgetCard>
  );
}
