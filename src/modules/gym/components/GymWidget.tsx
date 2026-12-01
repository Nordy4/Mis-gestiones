import { Link } from 'react-router';
import { Dumbbell, Play } from 'lucide-react';
import { WidgetCard, WidgetEmpty } from '@/core/components/WidgetCard';
import { formatDateShort, shiftDays, todayKey } from '@/core/lib/format';
import { useActiveWorkout, useRoutineNames, useWorkouts } from '../data/hooks';
import { formatDuration } from '../lib/timer';
import { gymPaths } from '../paths';

function dayLabel(date: string, today: string): string {
  if (date === today) return 'hoy';
  if (date === shiftDays(today, -1)) return 'ayer';
  return formatDateShort(date);
}

/** Tarjeta del Panel: entreno en curso o el último, entrenos del mes y los últimos 7 días. */
export function GymWidget() {
  const today = todayKey();
  const active = useActiveWorkout();
  const names = useRoutineNames();
  const workouts = useWorkouts(shiftDays(today, -62), today);

  const monthPrefix = today.slice(0, 7);
  const monthName = new Date().toLocaleDateString('es-ES', { month: 'long' });
  const list = workouts ?? [];
  const last = [...list].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const monthCount = list.filter((w) => w.date.startsWith(monthPrefix)).length;
  const trainedDays = new Set(list.map((w) => w.date));
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDays(today, i - 6));

  const buttonClass =
    'mt-auto flex h-11 items-center justify-center gap-1.5 rounded-xl bg-accent text-sm font-semibold text-accent-ink active:bg-accent-strong';

  return (
    <WidgetCard icon={Dumbbell} title="Gym" to={gymPaths.home}>
      {active ? (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-amber-300 lg:text-[13px]">Entrenando ahora</span>
          <span className="truncate text-[15px] font-semibold lg:text-lg">{names?.[active.routineId] ?? 'Rutina'}</span>
        </div>
      ) : last ? (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-muted lg:text-[13px]">Último entreno</span>
          <span className="truncate text-[15px] font-semibold lg:text-lg">
            {names?.[last.routineId] ?? 'Rutina'} · {dayLabel(last.date, today)}
          </span>
          <span className="text-xs text-muted lg:text-[13px]">{formatDuration(last.durationSeconds)}</span>
        </div>
      ) : (
        <WidgetEmpty>Sin entrenos en los últimos dos meses.</WidgetEmpty>
      )}

      <div className="flex flex-col gap-1.5 lg:gap-2">
        <span className="text-xs text-muted first-letter:uppercase lg:text-[13px]">
          {monthName} · {monthCount} entreno{monthCount === 1 ? '' : 's'}
        </span>
        <div
          className="grid grid-cols-7 gap-1 lg:gap-1.5"
          role="img"
          aria-label={`Últimos 7 días: ${last7.filter((d) => trainedDays.has(d)).length} con entreno`}
        >
          {last7.map((d) => (
            <span
              key={d}
              className={`h-2 rounded-[3px] lg:h-2.5 ${trainedDays.has(d) ? 'bg-accent' : 'bg-[#23232d]'} ${
                d === today && !trainedDays.has(d) ? 'outline outline-1 outline-[#4a4a58]' : ''
              }`}
            />
          ))}
        </div>
      </div>

      {active ? (
        <Link to={gymPaths.workout(active.routineId)} className={buttonClass}>
          <Play className="size-3.5 fill-current" /> Seguir
        </Link>
      ) : (
        <Link to={gymPaths.home} className={buttonClass}>
          <Play className="size-3.5 fill-current" /> Empezar<span className="hidden lg:inline"> entreno</span>
        </Link>
      )}
    </WidgetCard>
  );
}
