import { HandCoins } from 'lucide-react';
import type { ModuleBadge } from '@/core/types';
import { WidgetCard, WidgetEmpty, WidgetRows, WidgetStat } from '@/core/components/WidgetCard';
import { formatMoney } from '@/core/lib/format';
import { useDebtorSummaries } from '../data/hooks';
import { deudasPaths } from '../paths';

/** Barra lateral: total que me deben. */
export function useDeudasBadge(): ModuleBadge | null {
  const summaries = useDebtorSummaries();
  const total = summaries?.reduce((sum, s) => sum + Math.max(0, s.balanceCents), 0) ?? 0;
  return total > 0 ? { text: formatMoney(total) } : null;
}

/** Tarjeta del Panel: total que me deben y las tres personas que más. */
export function DeudasWidget() {
  const summaries = useDebtorSummaries();
  const owing = (summaries ?? []).filter((s) => s.balanceCents > 0).sort((a, b) => b.balanceCents - a.balanceCents);
  const total = owing.reduce((sum, s) => sum + s.balanceCents, 0);

  return (
    <WidgetCard icon={HandCoins} title="Deudas" to={deudasPaths.home}>
      <WidgetStat label="Te deben" value={formatMoney(total)} />
      {summaries && owing.length === 0 ? (
        <WidgetEmpty>Nadie te debe nada.</WidgetEmpty>
      ) : (
        <WidgetRows
          rows={owing.slice(0, 3).map((s) => ({
            key: s.debtor.id,
            label: s.debtor.name,
            value: <span className="num text-text">{formatMoney(s.balanceCents)}</span>,
          }))}
        />
      )}
    </WidgetCard>
  );
}
