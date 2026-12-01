import { useState } from 'react';
import { Link } from 'react-router';
import { Briefcase } from 'lucide-react';
import type { ModuleBadge } from '@/core/types';
import { Button } from '@/core/components/Button';
import { WidgetCard } from '@/core/components/WidgetCard';
import { todayKey } from '@/core/lib/format';
import { useNow } from '@/core/lib/useNow';
import { trabajoRepo, useAllShifts, useOpenShift, useShifts } from '../data/hooks';
import { trabajoPaths } from '../paths';
import { ShiftSheet } from './ShiftSheet';
import { addDays, formatHM, mondayOf, timeOf, totalMinutes } from '../lib/time';
import { scheduleFor } from '../lib/schedule';
import { balanceMinutes, formatBalance } from '../lib/balance';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V'];

/** Barra lateral: "Dentro" mientras hay un tramo abierto. */
export function useTrabajoBadge(): ModuleBadge | null {
  const open = useOpenShift();
  return open ? { text: 'Dentro', tone: 'warning' } : null;
}

/** Tarjeta del Panel: estado, horas de hoy (contando el tramo abierto), horas extra y fichar. */
export function TrabajoWidget() {
  const today = todayKey();
  const monday = mondayOf(today);
  const open = useOpenShift();
  const week = useShifts(monday, addDays(monday, 6));
  const all = useAllShifts();
  const now = useNow(!!open, 30_000);
  const [adding, setAdding] = useState(false);

  if (open === undefined || !week || !all) return <WidgetCard icon={Briefcase} title="Trabajo" to={trabajoPaths.home} wide>{null}</WidgetCard>;

  const todayShifts = week.filter((s) => s.date === today);
  // El tramo abierto cuenta lo que llevas desde la entrada (la comida se descuenta al fichar la salida).
  const openMinutes = open && open.date === today ? Math.max(0, Math.round((now - Date.parse(open.startAt)) / 60000)) : 0;
  const todayMinutes = totalMinutes(todayShifts) + openMinutes;
  const expected = scheduleFor(today).expectedMinutes;
  const balance = balanceMinutes(all, today);
  const weekBalance = balanceMinutes(all, today, monday);

  const days = WEEKDAYS.map((label, i) => {
    const date = addDays(monday, i);
    const minutes = totalMinutes(week.filter((s) => s.date === date)) + (date === today ? openMinutes : 0);
    return { label, date, minutes, ratio: Math.min(1, minutes / (scheduleFor(date).expectedMinutes || 540)) };
  });

  return (
    <WidgetCard icon={Briefcase} title="Trabajo" to={trabajoPaths.home} wide>
      {open ? (
        <span className="flex items-center gap-1.5 text-xs text-amber-300 lg:text-[13px]">
          <span className="size-[7px] rounded-full bg-amber-300" />
          Dentro<span className="hidden lg:inline"> desde las</span>
          <span className="lg:hidden">·</span> {timeOf(open.startAt)}
        </span>
      ) : (
        <span className="text-xs text-muted lg:text-[13px]">Fuera</span>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="num truncate text-2xl leading-tight font-semibold lg:text-[40px]">{formatHM(todayMinutes)}</span>
          {expected > 0 && <span className="shrink-0 text-xs text-muted lg:text-sm">de {formatHM(expected)}</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#23232d] lg:h-2">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${expected ? Math.min(100, (todayMinutes / expected) * 100) : 0}%` }}
          />
        </div>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#1a1a23] px-2.5 py-2 lg:px-3.5 lg:py-3">
          <span className="text-[11px] text-muted lg:text-xs">Horas extra</span>
          <span className={`num truncate text-[15px] font-semibold lg:text-xl ${balance > 0 ? 'text-accent' : balance < 0 ? 'text-danger' : ''}`}>
            {formatBalance(balance)}
          </span>
          <span className="hidden text-xs text-muted lg:block">Esta semana {formatBalance(weekBalance)}</span>
        </div>
        <Link
          to={trabajoPaths.calendar(today)}
          aria-label="Horas por día esta semana (abre el calendario)"
          className="hidden h-14 items-end gap-2 lg:flex"
        >
          {days.map((d) => (
            <span key={d.date} className="flex flex-col items-center gap-1">
              <span
                className={`w-4 rounded-[5px] ${d.date === today ? 'bg-accent' : d.minutes ? 'bg-[#3a3050]' : 'bg-[#23232d]'}`}
                style={{ height: `${Math.max(4, Math.round(d.ratio * 38))}px` }}
              />
              <span className={`text-[11px] ${d.date === today ? 'font-semibold text-text' : 'text-muted'}`}>{d.label}</span>
            </span>
          ))}
        </Link>
      </div>

      <div className="mt-auto flex gap-2.5">
        {/* Solo en escritorio: en el móvil no cabe y ya está en la pantalla de Trabajo. */}
        <div className="hidden flex-1 lg:flex">
          <Button variant="ghost" block className="border border-border whitespace-nowrap" onClick={() => setAdding(true)}>
            Añadir horas
          </Button>
        </div>
        {open ? (
          <Button variant="warning" className="flex-1 lg:flex-[1.3]" onClick={() => void trabajoRepo.clockOut(open.id)}>
            Fichar salida
          </Button>
        ) : (
          <Button className="flex-1 lg:flex-[1.3]" onClick={() => void trabajoRepo.clockIn().catch(() => undefined)}>
            Fichar entrada
          </Button>
        )}
      </div>

      <ShiftSheet
        open={adding}
        onSubmit={(input) => trabajoRepo.addShift(input).then(() => undefined)}
        onClose={() => setAdding(false)}
      />
    </WidgetCard>
  );
}
