import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import type { ModuleDefinition } from '@/core/types';
import { Screen } from '@/core/components/Screen';
import { modules } from '@/modules/registry';
import { HubTabs } from './HubTabs';

/** Nombre del usuario en el saludo (el mismo que "me" en Gym). */
const USER_NAME = 'Goyo';

function greeting(hour: number): string {
  if (hour >= 6 && hour < 14) return 'Buenos días';
  if (hour >= 14 && hour < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

/** Tarjeta para un módulo que aún no tiene `widget`: nombre y descripción. */
function FallbackCard({ m }: { m: ModuleDefinition }) {
  const Icon = m.icon;
  return (
    <Link to={`/${m.path}`} className="card flex min-w-0 flex-col gap-3 rounded-[18px] p-3.5 active:bg-surface-2 lg:rounded-[20px] lg:p-5">
      <span className="flex items-center gap-2">
        <span className="grid size-[30px] shrink-0 place-items-center rounded-[9px] bg-accent/15 text-accent lg:size-9">
          <Icon className="size-[18px] lg:size-5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold lg:text-[15px]">{m.name}</span>
        <ChevronRight className="size-4 text-muted" />
      </span>
      {m.description && <span className="text-[13px] text-muted">{m.description}</span>}
    </Link>
  );
}

/** Panel de vida: una tarjeta por módulo con lo importante de hoy. */
export function HomeScreen() {
  const now = new Date();
  const date = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Screen title={`${greeting(now.getHours())}, ${USER_NAME}`} subtitle={date} wide footer={<HubTabs />} footerMobileOnly>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] lg:gap-4">
        {modules.map((m) => {
          const Widget = m.widget;
          return Widget ? <Widget key={m.id} /> : <FallbackCard key={m.id} m={m} />;
        })}
      </div>
    </Screen>
  );
}
