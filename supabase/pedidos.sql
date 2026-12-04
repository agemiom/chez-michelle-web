-- Chez Michelle · Pedidos con pago QR, delivery con motos afiliadas y reservas
-- Correr después de schema.sql. Se puede correr más de una vez.

-- ───────── Ajustes nuevos ─────────
alter table public.settings add column if not exists qr_img text default '';          -- QR fijo del banco (imagen)
alter table public.settings add column if not exists qr_bank text default '';         -- banco / titular que se muestra
alter table public.settings add column if not exists delivery_pay text default 'moto'; -- 'moto' = se paga al motoquero · 'qr' = segundo QR
alter table public.settings add column if not exists pickup_addr text default '';     -- dónde se retira

-- ───────── Motos afiliadas ─────────
create table if not exists public.riders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,          -- solo dígitos con código de país: 5917xxxxxxx
  zone text default '',
  active boolean default true,
  created_at timestamptz default now()
);

-- ───────── Pedidos ─────────
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  token uuid not null unique default gen_random_uuid(),   -- link privado del cliente
  customer_name text not null,
  phone text not null,
  mode text not null check (mode in ('pickup', 'delivery')),
  address text default '',
  ref text default '',
  lat double precision,
  lng double precision,
  wanted_date date,
  wanted_time text default '',
  note text default '',
  items jsonb not null,
  subtotal numeric(10,2) not null,
  status text not null default 'esperando_pago' check (status in
    ('esperando_pago', 'pagado', 'cotizando_envio', 'envio_cotizado', 'listo', 'en_camino', 'entregado', 'retirado', 'cancelado')),
  paid_at timestamptz,
  payment_ref text default '',
  qr_data text default '',               -- QR dinámico del banco cuando hay integración
  delivery_cost numeric(10,2),
  delivery_paid boolean default false,
  rider_id uuid references public.riders(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_rider_idx on public.orders (rider_id);

create table if not exists public.rider_quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid not null references public.riders(id) on delete cascade,
  amount numeric(10,2) not null,
  chosen boolean default false,
  created_at timestamptz default now(),
  unique (order_id, rider_id)
);
create index if not exists rider_quotes_rider_idx on public.rider_quotes (rider_id);

-- Registro de mensajes de WhatsApp (enviados y recibidos)
create table if not exists public.wa_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  direction text not null check (direction in ('out', 'in')),
  phone text not null,
  body text not null,
  status text default 'enviado',        -- enviado · manual · error
  created_at timestamptz default now()
);
create index if not exists wa_messages_order_idx on public.wa_messages (order_id);

-- ───────── Reservas ─────────
create table if not exists public.brunch_slots (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 0 and 6),   -- 0 domingo … 6 sábado
  time text not null check (time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  capacity int not null default 20 check (capacity > 0),  -- personas por turno
  active boolean default true,
  unique (weekday, time)
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  kind text not null check (kind in ('brunch', 'celebracion')),
  date date not null,
  time text default '',
  people int not null check (people between 1 and 200),
  name text not null,
  phone text not null,
  occasion text default '',
  note text default '',
  status text not null check (status in ('confirmada', 'solicitud', 'aprobada', 'rechazada', 'cancelada')),
  quote numeric(10,2),
  created_at timestamptz default now()
);
create index if not exists reservations_date_idx on public.reservations (date, kind);

-- Turnos de brunch iniciales (editables en el panel)
insert into public.brunch_slots (weekday, time, capacity) values
  (6, '09:00', 20), (6, '10:30', 20), (6, '12:00', 20),
  (0, '09:00', 20), (0, '10:30', 20), (0, '12:00', 20)
on conflict (weekday, time) do nothing;

-- ───────── Seguridad ─────────
alter table public.riders enable row level security;
alter table public.orders enable row level security;
alter table public.rider_quotes enable row level security;
alter table public.wa_messages enable row level security;
alter table public.brunch_slots enable row level security;
alter table public.reservations enable row level security;

grant select, insert, update, delete on public.riders, public.orders, public.rider_quotes,
  public.wa_messages, public.brunch_slots, public.reservations to authenticated;
grant select on public.brunch_slots to anon;

do $$
declare t text;
begin
  foreach t in array array['riders', 'orders', 'rider_quotes', 'wa_messages', 'brunch_slots', 'reservations'] loop
    execute format('drop policy if exists "admin todo" on public.%I', t);
    execute format('create policy "admin todo" on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;
drop policy if exists "turnos publicos" on public.brunch_slots;
create policy "turnos publicos" on public.brunch_slots for select to anon using (active);

-- El público no lee ni escribe tablas de pedidos o reservas directamente:
-- todo pasa por estas funciones, que validan los datos y recalculan precios.

create or replace function public.create_order(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  it jsonb; prod record; pr jsonb; q int;
  items jsonb := '[]'::jsonb; total numeric := 0; n int := 0;
  o record;
begin
  if coalesce(length(trim(p->>'name')), 0) < 2 or length(p->>'name') > 80 then raise exception 'Nombre inválido'; end if;
  if coalesce(length(regexp_replace(p->>'phone', '\D', '', 'g')), 0) not between 7 and 15 then raise exception 'Teléfono inválido'; end if;
  if (p->>'mode') not in ('pickup', 'delivery') then raise exception 'Modo inválido'; end if;
  if p->>'mode' = 'delivery' and coalesce(length(trim(p->>'address')), 0) < 4 and (p->>'lat') is null then
    raise exception 'Falta la dirección o ubicación';
  end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 or jsonb_array_length(p->'items') > 40 then
    raise exception 'Pedido vacío';
  end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    select id, name, prices, available into prod from public.products where id = it->>'id';
    if prod.id is null or prod.available is false then raise exception 'Producto no disponible'; end if;
    pr := prod.prices -> ((it->>'i')::int);
    if pr is null then raise exception 'Presentación no válida'; end if;
    q := least(greatest(coalesce((it->>'qty')::int, 1), 1), 50);
    items := items || jsonb_build_object('id', prod.id, 'name', prod.name, 'label', coalesce(pr->>'label', ''),
                                         'price', (pr->>'price')::numeric, 'qty', q);
    total := total + (pr->>'price')::numeric * q;
    n := n + 1;
  end loop;

  insert into public.orders (customer_name, phone, mode, address, ref, lat, lng, wanted_date, wanted_time, note, items, subtotal)
  values (
    left(trim(p->>'name'), 80),
    regexp_replace(p->>'phone', '\D', '', 'g'),
    p->>'mode',
    left(coalesce(p->>'address', ''), 300),
    left(coalesce(p->>'ref', ''), 200),
    case when (p->>'lat') ~ '^-?[0-9.]+$' then (p->>'lat')::double precision end,
    case when (p->>'lng') ~ '^-?[0-9.]+$' then (p->>'lng')::double precision end,
    case when (p->>'date') ~ '^\d{4}-\d{2}-\d{2}$' then (p->>'date')::date end,
    left(coalesce(p->>'time', ''), 20),
    left(coalesce(p->>'note', ''), 500),
    items, total)
  returning token, code into o;
  return jsonb_build_object('token', o.token, 'code', o.code);
end $$;

create or replace function public.get_order(p_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'mode', o.mode, 'name', split_part(o.customer_name, ' ', 1),
    'items', o.items, 'subtotal', o.subtotal, 'delivery_cost', o.delivery_cost, 'delivery_paid', o.delivery_paid,
    'address', o.address, 'wanted_date', o.wanted_date, 'wanted_time', o.wanted_time,
    'qr_data', o.qr_data, 'created_at', o.created_at, 'paid_at', o.paid_at,
    'rider', split_part(r.name, ' ', 1))
  from public.orders o left join public.riders r on r.id = o.rider_id
  where o.token = p_token
$$;

create or replace function public.brunch_availability(p_date date)
returns table (slot_time text, capacity int, taken int)
language sql stable security definer set search_path = '' as $$
  select s.time, s.capacity,
         coalesce((select sum(r.people)::int from public.reservations r
                   where r.kind = 'brunch' and r.date = p_date and r.time = s.time
                     and r.status in ('confirmada', 'aprobada')), 0)
  from public.brunch_slots s
  where s.active and s.weekday = extract(dow from p_date)::int and p_date >= current_date
  order by s.time
$$;

create or replace function public.create_reservation(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d date; ppl int; slot record; used int; st text; r record;
begin
  if coalesce(length(trim(p->>'name')), 0) < 2 or length(p->>'name') > 80 then raise exception 'Nombre inválido'; end if;
  if coalesce(length(regexp_replace(p->>'phone', '\D', '', 'g')), 0) not between 7 and 15 then raise exception 'Teléfono inválido'; end if;
  if (p->>'kind') not in ('brunch', 'celebracion') then raise exception 'Tipo inválido'; end if;
  if (p->>'date') !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Fecha inválida'; end if;
  d := (p->>'date')::date;
  if d < current_date or d > current_date + 180 then raise exception 'Fecha fuera de rango'; end if;
  ppl := coalesce((p->>'people')::int, 0);
  if ppl < 1 or ppl > 200 then raise exception 'Cantidad de personas inválida'; end if;

  if p->>'kind' = 'brunch' then
    select * into slot from public.brunch_slots
      where active and weekday = extract(dow from d)::int and time = p->>'time' for update;
    if slot.id is null then raise exception 'Ese turno no existe'; end if;
    select coalesce(sum(people), 0) into used from public.reservations
      where kind = 'brunch' and date = d and time = slot.time and status in ('confirmada', 'aprobada');
    if used + ppl > slot.capacity then raise exception 'No quedan lugares en ese turno'; end if;
    st := 'confirmada';
  else
    st := 'solicitud';
  end if;

  insert into public.reservations (kind, date, time, people, name, phone, occasion, note, status)
  values (p->>'kind', d, left(coalesce(p->>'time', ''), 20), ppl, left(trim(p->>'name'), 80),
          regexp_replace(p->>'phone', '\D', '', 'g'), left(coalesce(p->>'occasion', ''), 120),
          left(coalesce(p->>'note', ''), 500), st)
  returning code, status into r;
  return jsonb_build_object('code', r.code, 'status', r.status);
end $$;

revoke all on function public.create_order(jsonb), public.get_order(uuid),
  public.brunch_availability(date), public.create_reservation(jsonb) from public;
grant execute on function public.create_order(jsonb), public.get_order(uuid),
  public.brunch_availability(date), public.create_reservation(jsonb) to anon, authenticated;

-- updated_at automático
create or replace function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function private.touch();

-- Varias fotos por producto (la primera es la portada; img queda como copia de la portada)
alter table public.products add column if not exists images text[] default '{}';
update public.products set images = array[img] where coalesce(img,'') <> '' and (images is null or cardinality(images) = 0);
