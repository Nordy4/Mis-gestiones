import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { RouteObject } from 'react-router';
import type { Transaction } from 'dexie';

/** Parte de datos de un módulo: sus tablas y cómo exportarlas/importarlas. */
export interface ModuleData {
  /**
   * Tablas Dexie del módulo. Las claves DEBEN llevar el prefijo `<idModulo>_`.
   * Formato Dexie: 'id, campoIndexado, [compuesto+indice]'.
   */
  schema: Record<string, string>;
  /** Devuelve todos los datos del módulo como objeto serializable a JSON. */
  exportData(): Promise<unknown>;
  /** Sustituye todos los datos del módulo por los recibidos (formato de exportData). */
  importData(data: unknown): Promise<void>;
  /** Datos iniciales. Se ejecuta una sola vez, la primera vez que se abre la app. */
  seed?(): Promise<void>;
  /**
   * Migración de datos. Se ejecuta dentro de la transacción de Dexie cada vez que la BD
   * existente sube de versión (no en instalaciones nuevas). DEBE ser idempotente:
   * comprobar el formato de los datos en vez de suponer de qué versión vienen.
   */
  upgrade?(tx: Transaction): Promise<void>;
  /**
   * Tarea periódica del módulo (core/lib/moduleTasks.ts): al abrir la app, al volver a ella
   * y cada minuto mientras está abierta. Debe ser rápida e idempotente.
   */
  tick?(): Promise<void>;
}

/** Lo que llega al compartir algo con la app. `link` = primer enlace http(s) encontrado. */
export interface SharedData {
  url: string | null;
  title: string | null;
  text: string | null;
  link: string | null;
}

export interface ShareTarget {
  /** Ruta relativa al módulo que recibe lo compartido ('' = su pantalla principal). */
  path: string;
  /**
   * Si se define, el módulo solo recibe lo que cumpla esto (p. ej. enlaces de Google Maps) y
   * tiene prioridad. El módulo SIN `accepts` es el destino por defecto (debe haber como mucho uno).
   */
  accepts?: (shared: SharedData) => boolean;
}

/** Definición de un módulo del hub. Se registra en src/modules/registry.ts. */
export interface ModuleDefinition {
  /** Identificador único, en minúsculas y sin espacios. También es el prefijo de sus tablas. */
  id: string;
  name: string;
  description?: string;
  icon: LucideIcon;
  /** Clases Tailwind para el color de la tarjeta/icono, por defecto el acento: 'bg-accent/15 text-accent'. */
  color: string;
  /** Ruta base del módulo, sin barra inicial: 'gym'. */
  path: string;
  /** Rutas relativas a `path` ('' = pantalla principal del módulo). */
  routes: RouteObject[];
  /**
   * Si se define, este módulo puede recibir lo que se comparte con la app (Android →
   * Compartir → Mi Vida). Llega a su ruta con `?url=&title=&text=` (core/lib/shareTarget.ts).
   */
  shareTarget?: ShareTarget;
  data?: ModuleData;
  /**
   * Tarjeta del módulo en el Panel (inicio). Usa `core/components/WidgetCard`. Si falta, el
   * panel pinta una tarjeta genérica con el nombre y la descripción.
   */
  widget?: ComponentType;
  /** Hook con un dato corto junto al nombre en la barra lateral ("Dentro", "245 €"…). */
  useBadge?: () => ModuleBadge | null;
  /**
   * Avisos push que ofrece el módulo (Ajustes → Notificaciones, uno por línea). Qué se manda y
   * cuándo lo decide la Edge Function `push-reminders` (core/lib/notifications.ts).
   */
  notifications?: NotificationTopic[];
}

export interface NotificationTopic {
  /** Tema que se guarda en `push_subscriptions.topics` y que filtra la Edge Function. */
  id: string;
  label: string;
  description: string;
}

export interface ModuleBadge {
  text: string;
  /** 'warning' = ámbar con punto (p. ej. estás dentro en Trabajo). Por defecto gris. */
  tone?: 'muted' | 'warning';
}
