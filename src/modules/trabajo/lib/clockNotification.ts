import { closeAppNotifications, showAppNotification, topicActive } from '@/core/lib/notifications';
import type { Shift } from '../data/types';
import { timeOf } from './time';

/**
 * La notificación de fichaje es UNA sola (mismo `tag`) que cambia según el estado:
 *  - Fuera: «Hora de fichar la entrada» con el botón «Fichar entrada» (la manda el servidor a las 9:00).
 *  - Dentro: «Estás trabajando» con el botón «Fichar salida» (la deja la app al fichar la entrada;
 *    a la hora de salida el servidor la sustituye por «Hora de fichar la salida», con sonido).
 * El botón abre la app en `#/trabajo?fichar=entrada|salida` (public/push-sw.js), que ficha.
 * El texto de los avisos del servidor está en supabase/functions/push-reminders.
 */
export const CLOCK_TAG = 'trabajo-fichar';
export const CLOCK_TOPIC = 'trabajo';

export type ClockAction = 'entrada' | 'salida';

/** Tras fichar la entrada: deja la notificación con el botón de salida (sin sonido). */
export async function showInsideNotification(shift: Shift): Promise<void> {
  if (!(await topicActive(CLOCK_TOPIC))) return;
  await showAppNotification({
    tag: CLOCK_TAG,
    title: 'Estás trabajando',
    body: `Dentro desde las ${timeOf(shift.startAt)}. Pulsa «Fichar salida» al acabar.`,
    data: { url: '#/trabajo', kind: 'salida' },
    actions: [{ action: 'fichar', title: 'Fichar salida' }],
    silent: true,
  });
}

/**
 * Quita la notificación si ya no vale para el estado actual (p. ej. fichaste desde la app o en
 * otro dispositivo, o se cerró la salida sola a las 22:00).
 */
export async function reconcileClockNotification(open: Shift | null): Promise<void> {
  await closeAppNotifications(CLOCK_TAG, (data) => (open ? data.kind === 'entrada' : data.kind === 'salida'));
}
