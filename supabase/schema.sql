-- Chez Michelle · estructura de la base de datos en Supabase
-- Pegá este archivo completo en Supabase → SQL Editor → Run.
-- Después corré seed.sql para cargar los productos.

-- Temporadas (Navidad, Tortas, Galletas, Eventos, Brunch…)
create table if not exists public.seasons (
  id text primary key,
  name text not null,
  sub text default '',
  note text default '',
  sort int default 99,
  active boolean default true,
  accent text default 'navy'
);

-- Productos. Un producto puede estar en varias temporadas.
create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  category text default '',
  description text default '',
  seasons text[] default '{}',
  prices jsonb default '[]'::jsonb,   -- [{"label":"8/10 personas","price":300}]
  img text default '',
  available boolean default true,
  sort int default 999,
  updated_at timestamptz default now()
);

-- Notas internas: solo las ve el equipo, nunca el catálogo público.
create table if not exists public.product_notes (
  product_id text primary key references public.products(id) on delete cascade,
  notes text default ''
);

-- Datos de contacto
create table if not exists public.settings (
  id text primary key default 'site',
  wa text default '',
  hours text default '',
  addr text default ''
);

-- Quién puede administrar (emails de las cuentas creadas en Authentication)
create table if not exists public.admins (
  email text primary key
);

alter table public.seasons enable row level security;
alter table public.products enable row level security;
alter table public.product_notes enable row level security;
alter table public.settings enable row level security;
alter table public.admins enable row level security;

-- Cada usuario solo puede ver si su propio email está en admins
drop policy if exists "ver mi fila de admin" on public.admins;
create policy "ver mi fila de admin" on public.admins for select to authenticated
  using (lower(email) = lower((select auth.jwt()) ->> 'email'));

-- Función auxiliar fuera del esquema público (no queda expuesta en la API)
create schema if not exists private;
create or replace function private.is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.admins a where lower(a.email) = lower((select auth.jwt()) ->> 'email'));
$$;
revoke all on function private.is_admin() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon, authenticated;

-- Acceso a la API de datos
grant select on public.seasons, public.products, public.settings to anon, authenticated;
grant insert, update, delete on public.seasons, public.products, public.settings to authenticated;
grant select, insert, update, delete on public.product_notes to authenticated;
grant select on public.admins to authenticated;

-- Lectura pública del catálogo
drop policy if exists "leer temporadas" on public.seasons;
create policy "leer temporadas" on public.seasons for select to anon, authenticated using (true);
drop policy if exists "leer productos" on public.products;
create policy "leer productos" on public.products for select to anon, authenticated using (true);
drop policy if exists "leer contacto" on public.settings;
create policy "leer contacto" on public.settings for select to anon, authenticated using (true);

-- Escritura solo para administradores
drop policy if exists "admin crea temporadas" on public.seasons;
create policy "admin crea temporadas" on public.seasons for insert to authenticated with check ((select private.is_admin()));
drop policy if exists "admin edita temporadas" on public.seasons;
create policy "admin edita temporadas" on public.seasons for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "admin borra temporadas" on public.seasons;
create policy "admin borra temporadas" on public.seasons for delete to authenticated using ((select private.is_admin()));

drop policy if exists "admin crea productos" on public.products;
create policy "admin crea productos" on public.products for insert to authenticated with check ((select private.is_admin()));
drop policy if exists "admin edita productos" on public.products;
create policy "admin edita productos" on public.products for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "admin borra productos" on public.products;
create policy "admin borra productos" on public.products for delete to authenticated using ((select private.is_admin()));

drop policy if exists "admin notas" on public.product_notes;
create policy "admin notas" on public.product_notes for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "admin crea contacto" on public.settings;
create policy "admin crea contacto" on public.settings for insert to authenticated with check ((select private.is_admin()));
drop policy if exists "admin edita contacto" on public.settings;
create policy "admin edita contacto" on public.settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- Fotos: bucket público "productos"
insert into storage.buckets (id, name, public) values ('productos', 'productos', true)
on conflict (id) do nothing;
drop policy if exists "fotos publicas" on storage.objects;
create policy "fotos publicas" on storage.objects for select to anon, authenticated using (bucket_id = 'productos');
drop policy if exists "fotos admin subir" on storage.objects;
create policy "fotos admin subir" on storage.objects for insert to authenticated with check (bucket_id = 'productos' and (select private.is_admin()));
drop policy if exists "fotos admin cambiar" on storage.objects;
create policy "fotos admin cambiar" on storage.objects for update to authenticated using (bucket_id = 'productos' and (select private.is_admin())) with check (bucket_id = 'productos' and (select private.is_admin()));
drop policy if exists "fotos admin borrar" on storage.objects;
create policy "fotos admin borrar" on storage.objects for delete to authenticated using (bucket_id = 'productos' and (select private.is_admin()));

-- Agregá acá el email de cada persona que va a administrar:
-- insert into public.admins (email) values ('andrea@ejemplo.com');
