-- Mi Vida · esquema de Supabase para la sincronización.
-- Pégalo entero en Supabase → SQL Editor → Run. Se puede ejecutar varias veces sin romper nada.
--
-- Una sola tabla genérica: cada fila es un registro de una tabla local (IndexedDB) de la app.
-- Así los módulos nuevos se sincronizan solos, sin tocar este esquema.

create table if not exists public.sync_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tbl        text        not null,               -- tabla local, p. ej. 'gym_exercises'
  id         text        not null,               -- id del registro (UUID de la app)
  data       jsonb,                              -- el registro tal cual (null si está borrado)
  deleted    boolean     not null default false, -- borrado: se mantiene la marca para los otros dispositivos
  updated_at timestamptz not null default now(), -- hora del servidor del último cambio (cursor de descarga)
  primary key (user_id, tbl, id)
);

create index if not exists sync_records_user_updated on public.sync_records (user_id, updated_at);

-- Validación en el servidor: aunque alguien use la API directamente con una sesión válida,
-- solo entran filas con forma de "registro de la app" y de tamaño razonable.
alter table public.sync_records drop constraint if exists sync_records_tbl_format;
alter table public.sync_records add constraint sync_records_tbl_format
  check (tbl ~ '^[a-z]+_[a-z0-9_]+$' and length(tbl) <= 64);
alter table public.sync_records drop constraint if exists sync_records_id_format;
alter table public.sync_records add constraint sync_records_id_format
  check (length(id) between 1 and 100 and id !~ '[[:cntrl:]]');
alter table public.sync_records drop constraint if exists sync_records_data_shape;
alter table public.sync_records add constraint sync_records_data_shape
  check (data is null or (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536));

-- La hora del cambio la pone siempre el servidor (no el reloj del móvil).
create or replace function public.sync_records_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.sync_records_touch() from public, anon, authenticated;

drop trigger if exists sync_records_touch on public.sync_records;
create trigger sync_records_touch
  before insert or update on public.sync_records
  for each row execute function public.sync_records_touch();

-- Seguridad: cada usuario solo ve y modifica sus propias filas.
alter table public.sync_records enable row level security;

drop policy if exists "sync_records: solo el dueño" on public.sync_records;
create policy "sync_records: solo el dueño" on public.sync_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.sync_records from anon;
grant select, insert, update, delete on public.sync_records to authenticated;

-- Mantener el proyecto activo (el plan gratuito lo pausa tras ~7 días sin uso).
-- La llama cada 3 días .github/workflows/supabase-keepalive.yml. Solo devuelve la hora:
-- no lee ni expone ningún dato.
create or replace function public.keepalive() returns timestamptz
language sql stable set search_path = '' as $$
  select now();
$$;

revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

-- Calendario de Gastos fijos (suscripción desde Google Calendar).
-- Cada usuario tiene un enlace privado con un token aleatorio. La Edge Function
-- `calendar-feed` (sin sesión, la llama Google) usa el token para leer SOLO los gastos fijos,
-- a través de gastos_feed_items, que solo puede ejecutar service_role (no está en la API pública).
create table if not exists public.calendar_feeds (
  user_id    uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  token      text        not null unique check (length(token) >= 32),
  created_at timestamptz not null default now()
);

-- Solo tokens hexadecimales largos (los genera la app con crypto.getRandomValues).
alter table public.calendar_feeds drop constraint if exists calendar_feeds_token_format;
alter table public.calendar_feeds add constraint calendar_feeds_token_format
  check (token ~ '^[0-9a-f]{32,128}$');

alter table public.calendar_feeds enable row level security;

drop policy if exists "calendar_feeds: solo el dueño" on public.calendar_feeds;
create policy "calendar_feeds: solo el dueño" on public.calendar_feeds
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.calendar_feeds from anon;
grant select, insert, update, delete on public.calendar_feeds to authenticated;

-- Gastos fijos (no borrados) del dueño de un token. Solo la tabla gastos_expenses.
create or replace function public.gastos_feed_items(p_token text) returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select r.data
  from public.sync_records r
  join public.calendar_feeds f on f.user_id = r.user_id
  where f.token = p_token
    and p_token ~ '^[0-9a-f]{32,128}$'
    and r.tbl = 'gastos_expenses'
    and not r.deleted
    and r.data is not null;
$$;

-- No es pública: solo la llama la Edge Function calendar-feed con service_role.
revoke all on function public.gastos_feed_items(text) from public, anon, authenticated;
grant execute on function public.gastos_feed_items(text) to service_role;

-- Notificaciones push (core/lib/notifications.ts). Una fila por dispositivo suscrito, con los
-- temas activados (p. ej. 'trabajo') y su zona horaria. La Edge Function `push-reminders` las lee
-- con service_role y borra las que el navegador da por caducadas (404/410).
create table if not exists public.push_subscriptions (
  endpoint   text        primary key,
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh     text        not null,
  auth       text        not null,
  topics     text[]      not null default '{}',
  time_zone  text        not null default 'Europe/Madrid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions drop constraint if exists push_subscriptions_shape;
alter table public.push_subscriptions add constraint push_subscriptions_shape check (
  endpoint ~ '^https://' and length(endpoint) <= 1000
  and p256dh ~ '^[A-Za-z0-9_-]{40,200}$'
  and auth ~ '^[A-Za-z0-9_-]{10,100}$'
  and cardinality(topics) <= 20
  and time_zone ~ '^[A-Za-z0-9_+/-]{1,64}$'
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions: solo el dueño" on public.push_subscriptions;
create policy "push_subscriptions: solo el dueño" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Avisos ya enviados (clave 'trabajo:entrada:2026-12-18'): push-reminders reintenta hasta 1 h
-- después de la hora si una llamada falla, y esto evita repetirlos. Solo service_role.
create table if not exists public.push_sent (
  user_id uuid        not null references auth.users (id) on delete cascade,
  key     text        not null check (length(key) <= 100),
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;

-- Recordatorios programados: pg_cron llama cada 5 min a la Edge Function push-reminders
-- (que decide qué toca según la hora local de cada dispositivo). Se autentica con un token
-- aleatorio guardado en Vault; la función lo comprueba con push_cron_token_ok (solo service_role).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_cron_token') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'push_cron_token',
      'Token con el que pg_cron llama a la Edge Function push-reminders');
  end if;
end $$;

create or replace function public.push_cron_token_ok(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'push_cron_token' and decrypted_secret = p_token
  );
$$;

revoke all on function public.push_cron_token_ok(text) from public, anon, authenticated;
grant execute on function public.push_cron_token_ok(text) to service_role;

select cron.schedule(
  'push-reminders',
  '*/5 * * * *',
  $cron$
  select net.http_post(
    url := 'https://qakodusxnrwkersrvgxt.supabase.co/functions/v1/push-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_token')
    ),
    body := '{"mode":"cron"}'::jsonb,
    timeout_milliseconds := 20000
  );
  $cron$
);

-- Archivos de la app (fotos del Armario). Bucket privado `files`: cada usuario solo lee y
-- escribe en su carpeta `<user_id>/…` (core/sync/files.ts). Solo imágenes de hasta 2 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "files: leer lo mío" on storage.objects;
create policy "files: leer lo mío" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "files: subir lo mío" on storage.objects;
create policy "files: subir lo mío" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "files: cambiar lo mío" on storage.objects;
create policy "files: cambiar lo mío" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "files: borrar lo mío" on storage.objects;
create policy "files: borrar lo mío" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
