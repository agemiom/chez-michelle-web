-- Chez Michelle · Recetario (tipo blog) y cursos (grabados y presenciales)
-- Lo público (título, foto, resumen, precio) se puede leer.
-- Lo pago (ingredientes y pasos de recetas pagas, videos de cursos) solo se entrega
-- a quien tiene una inscripción pagada, a través de get_enrollment().

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text default '',
  images text[] default '{}',
  time_min int,
  servings text default '',
  difficulty text default '',
  tags text[] default '{}',
  access text not null default 'free' check (access in ('free', 'paid')),
  price numeric(10,2) default 0,
  published boolean default false,
  published_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.recipe_content (
  recipe_id uuid primary key references public.recipes(id) on delete cascade,
  intro text default '',
  ingredients jsonb default '[]'::jsonb,   -- [{"group":"Masa","items":["250 g de harina", …]}]
  steps jsonb default '[]'::jsonb,         -- ["Precalentar el horno…", …]
  tips text default ''
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('grabado', 'presencial')),
  title text not null,
  excerpt text default '',
  description text default '',
  images text[] default '{}',
  price numeric(10,2) default 0,
  level text default '',
  -- presencial
  starts_at timestamptz,
  duration text default '',
  place text default '',
  capacity int,
  includes text default '',
  published boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  sort int default 0,
  title text not null,
  description text default '',
  duration text default '',
  free_preview boolean default false,
  video_url text default ''
);
create index if not exists course_lessons_course_idx on public.course_lessons (course_id, sort);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  token uuid not null unique default gen_random_uuid(),
  item_type text not null check (item_type in ('recipe', 'course')),
  recipe_id uuid references public.recipes(id) on delete set null,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  name text not null,
  phone text not null,
  email text default '',
  amount numeric(10,2) not null,
  status text not null default 'esperando_pago' check (status in ('esperando_pago', 'pagado', 'cancelado')),
  paid_at timestamptz,
  payment_ref text default '',
  created_at timestamptz default now()
);
create index if not exists enrollments_course_idx on public.enrollments (course_id, status);
create index if not exists enrollments_recipe_idx on public.enrollments (recipe_id);
create index if not exists enrollments_status_idx on public.enrollments (status, created_at desc);

alter table public.recipes enable row level security;
alter table public.recipe_content enable row level security;
alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.enrollments enable row level security;

grant select, insert, update, delete on public.recipes, public.recipe_content, public.courses,
  public.course_lessons, public.enrollments to authenticated;
grant select on public.recipes, public.courses to anon;
grant select on public.recipe_content to anon;
-- De las lecciones el público ve todo menos el enlace del video
revoke all on public.course_lessons from anon;
grant select (id, course_id, sort, title, description, duration, free_preview) on public.course_lessons to anon;

do $$
declare t text;
begin
  foreach t in array array['recipes', 'recipe_content', 'courses', 'course_lessons', 'enrollments'] loop
    execute format('drop policy if exists "admin todo" on public.%I', t);
    execute format('create policy "admin todo" on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;

drop policy if exists "recetas publicadas" on public.recipes;
create policy "recetas publicadas" on public.recipes for select to anon using (published);
drop policy if exists "contenido de recetas gratis" on public.recipe_content;
create policy "contenido de recetas gratis" on public.recipe_content for select to anon
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.published and r.access = 'free'));
drop policy if exists "cursos publicados" on public.courses;
create policy "cursos publicados" on public.courses for select to anon using (published);
drop policy if exists "lecciones de cursos publicados" on public.course_lessons;
create policy "lecciones de cursos publicados" on public.course_lessons for select to anon
  using (exists (select 1 from public.courses c where c.id = course_id and c.published));

-- Lugares que quedan en un taller presencial
create or replace function public.course_seats(p_course uuid)
returns int language sql stable security definer set search_path = '' as $$
  select case when c.capacity is null then null
    else greatest(c.capacity - (select count(*) from public.enrollments e
      where e.course_id = c.id and (e.status = 'pagado' or (e.status = 'esperando_pago' and e.created_at > now() - interval '48 hours'))), 0)::int end
  from public.courses c where c.id = p_course and c.published
$$;

-- Videos de muestra gratis de un curso grabado
create or replace function public.course_previews(p_course uuid)
returns table (lesson_id uuid, video_url text)
language sql stable security definer set search_path = '' as $$
  select l.id, l.video_url from public.course_lessons l join public.courses c on c.id = l.course_id
  where l.course_id = p_course and l.free_preview and c.published
$$;

create or replace function public.create_enrollment(p jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; c record; e record; seats int;
begin
  if coalesce(length(trim(p->>'name')), 0) < 2 or length(p->>'name') > 80 then raise exception 'Nombre inválido'; end if;
  if coalesce(length(regexp_replace(p->>'phone', '\D', '', 'g')), 0) not between 7 and 15 then raise exception 'Teléfono inválido'; end if;
  if p->>'type' = 'recipe' then
    select * into r from public.recipes where id = (p->>'id')::uuid and published and access = 'paid';
    if r.id is null then raise exception 'Receta no disponible'; end if;
    insert into public.enrollments (item_type, recipe_id, title, name, phone, email, amount)
    values ('recipe', r.id, r.title, left(trim(p->>'name'), 80), regexp_replace(p->>'phone', '\D', '', 'g'), left(coalesce(p->>'email', ''), 120), r.price)
    returning token, code into e;
  elsif p->>'type' = 'course' then
    select * into c from public.courses where id = (p->>'id')::uuid and published for update;
    if c.id is null then raise exception 'Curso no disponible'; end if;
    if c.kind = 'presencial' and c.starts_at is not null and c.starts_at < now() then raise exception 'El taller ya pasó'; end if;
    seats := public.course_seats(c.id);
    if seats is not null and seats < 1 then raise exception 'No quedan cupos'; end if;
    insert into public.enrollments (item_type, course_id, title, name, phone, email, amount, status, paid_at)
    values ('course', c.id, c.title, left(trim(p->>'name'), 80), regexp_replace(p->>'phone', '\D', '', 'g'), left(coalesce(p->>'email', ''), 120), c.price,
      case when c.price > 0 then 'esperando_pago' else 'pagado' end, case when c.price > 0 then null else now() end)
    returning token, code into e;
  else
    raise exception 'Tipo inválido';
  end if;
  return jsonb_build_object('token', e.token, 'code', e.code);
end $$;

-- Lo que ve el cliente en su página de acceso. El contenido pago solo sale si está pagado.
create or replace function public.get_enrollment(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e record; out jsonb;
begin
  select * into e from public.enrollments where token = p_token;
  if e.id is null then return null; end if;
  out := jsonb_build_object('code', e.code, 'type', e.item_type, 'title', e.title, 'name', split_part(e.name, ' ', 1),
    'amount', e.amount, 'status', e.status, 'paid_at', e.paid_at);
  if e.item_type = 'recipe' then
    out := out || jsonb_build_object('recipe', (select to_jsonb(r) - 'price' from public.recipes r where r.id = e.recipe_id));
    if e.status = 'pagado' then
      out := out || jsonb_build_object('content', (select to_jsonb(x) from public.recipe_content x where x.recipe_id = e.recipe_id));
    end if;
  else
    out := out || jsonb_build_object('course', (select to_jsonb(c) from public.courses c where c.id = e.course_id));
    out := out || jsonb_build_object('lessons', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'description', l.description,
      'duration', l.duration, 'video_url', case when e.status = 'pagado' or l.free_preview then l.video_url else '' end) order by l.sort), '[]'::jsonb)
      from public.course_lessons l where l.course_id = e.course_id));
  end if;
  return out;
end $$;

revoke all on function public.course_seats(uuid), public.course_previews(uuid), public.create_enrollment(jsonb), public.get_enrollment(uuid) from public;
grant execute on function public.course_seats(uuid), public.course_previews(uuid), public.create_enrollment(jsonb), public.get_enrollment(uuid) to anon, authenticated;
