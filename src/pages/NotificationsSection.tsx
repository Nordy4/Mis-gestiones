import { useState } from 'react';
import { Bell, BellOff, Send } from 'lucide-react';
import { Button } from '@/core/components/Button';
import { pushSupported, sendTestPush, setTopic, useEnabledTopics } from '@/core/lib/notifications';
import { useSyncStatus } from '@/core/sync/hooks';
import { modules } from '@/modules/registry';

type Status = { kind: 'ok' | 'error'; text: string } | null;

/** Ajustes → Notificaciones: un interruptor por cada aviso que ofrecen los módulos. */
export function NotificationsSection() {
  const enabled = useEnabledTopics();
  const signedIn = useSyncStatus().state !== 'signed-out';
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const topics = modules.flatMap((m) => (m.notifications ?? []).map((t) => ({ ...t, module: m.name })));
  if (topics.length === 0) return null;

  const supported = pushSupported();
  const blocked = supported && Notification.permission === 'denied';

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true);
    setStatus(null);
    try {
      const msg = await fn();
      if (msg) setStatus({ kind: 'ok', text: msg });
    } catch (err) {
      setStatus({ kind: 'error', text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border/60 bg-surface p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        {enabled?.length ? <Bell className="size-5 text-accent" /> : <BellOff className="size-5 text-muted" />}
        Notificaciones
      </h2>
      <p className="mt-1 text-sm text-muted">
        {!supported
          ? 'Este navegador no admite notificaciones. En Android, instala la app desde Chrome.'
          : !signedIn
            ? 'Inicia sesión arriba para recibir avisos en este dispositivo.'
            : 'Avisos en este dispositivo, aunque la app esté cerrada.'}
      </p>
      {blocked && (
        <p className="mt-2 rounded-xl bg-danger/15 px-3 py-2 text-sm text-danger">
          Las notificaciones están bloqueadas. Actívalas en los ajustes del navegador para Mi Vida.
        </p>
      )}

      <ul className="mt-3 divide-y divide-border/60">
        {topics.map((t) => {
          const on = enabled?.includes(t.id) ?? false;
          return (
            <li key={t.id} className="flex items-start gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {t.module} · {t.label}
                </p>
                <p className="mt-0.5 text-xs text-muted">{t.description}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${t.module}: ${t.label}`}
                disabled={busy || !supported || !signedIn || enabled === undefined}
                onClick={() =>
                  run(async () => {
                    await setTopic(t.id, !on);
                    return on ? 'Aviso desactivado.' : 'Aviso activado en este dispositivo.';
                  })
                }
                className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-accent' : 'bg-surface-2'}`}
              >
                <span
                  className={`absolute top-1 left-1 size-5 rounded-full transition-transform ${on ? 'translate-x-5 bg-accent-ink' : 'bg-muted'}`}
                />
              </button>
            </li>
          );
        })}
      </ul>

      {!!enabled?.length && signedIn && (
        <Button
          variant="secondary"
          block
          className="mt-2"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const sent = await sendTestPush();
              return sent ? 'Enviada. Debería llegarte en unos segundos.' : 'No hay ningún dispositivo suscrito todavía.';
            })
          }
        >
          <Send className="size-4" /> Probar notificación
        </Button>
      )}

      {status && (
        <p
          role="status"
          className={`mt-3 rounded-xl px-3 py-2 text-sm ${status.kind === 'ok' ? 'bg-accent/15 text-accent' : 'bg-danger/15 text-danger'}`}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}
