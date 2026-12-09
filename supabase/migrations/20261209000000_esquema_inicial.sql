-- =====================================================================
-- Bryan Jiménez | Web Studio — Esquema inicial (Supabase / PostgreSQL)
-- Ejecutar UNA vez en un proyecto nuevo: SQL Editor → pegar → Run,
-- o `supabase db push` con la CLI. Es idempotente solo en parte
-- (usa IF NOT EXISTS en tablas e índices); no lo ejecutes sobre datos reales
-- sin revisar antes.
-- Moneda: DOP. Importes en numeric(12,2).
-- =====================================================================


-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Perfiles y roles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 120),
  role        text not null default 'viewer' check (role in ('admin', 'staff', 'viewer')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ¿El usuario actual es administrador? SECURITY DEFINER evita recursión en RLS.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Crear perfil al registrarse un usuario (rol mínimo; se promueve a admin por SQL)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.email), 120))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Catálogo: servicios, características y plantillas
-- ---------------------------------------------------------------------
create table if not exists public.services (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name          text not null check (char_length(name) between 2 and 120),
  description   text,
  base_price    numeric(12,2) not null default 0 check (base_price >= 0),
  price_is_from boolean not null default true,
  active        boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.service_features (
  id          uuid primary key default gen_random_uuid(),
  service_id  uuid not null references public.services (id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 200),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists service_features_service_idx on public.service_features (service_id);

create table if not exists public.templates (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name         text not null,
  sector       text,
  description  text,
  demo_url     text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Clientes y proyectos
-- ---------------------------------------------------------------------
create table if not exists public.clients (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 2 and 120),
  business_name  text,
  business_type  text,
  email          text check (email is null or email = '' or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone          text,
  city           text,
  source         text,
  status         text not null default 'prospecto' check (status in ('prospecto', 'activo', 'inactivo')),
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists clients_status_idx on public.clients (status);
create index if not exists clients_name_idx on public.clients (lower(name));

create table if not exists public.projects (
  id             uuid primary key default gen_random_uuid(),
  client_id      uuid not null references public.clients (id) on delete restrict,
  service_id     uuid references public.services (id) on delete set null,
  template_id    uuid references public.templates (id) on delete set null,
  name           text not null check (char_length(name) between 2 and 160),
  status         text not null default 'prospecto' check (status in (
                   'prospecto', 'cotizacion', 'pendiente_anticipo', 'en_diseno', 'en_desarrollo',
                   'en_revision', 'en_pruebas', 'completado', 'entregado', 'cancelado')),
  agreed_amount  numeric(12,2) not null default 0 check (agreed_amount >= 0),
  start_date     date,
  due_date       date,
  delivered_at   date,
  site_url       text,
  repo_url       text,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint projects_dates_chk check (due_date is null or start_date is null or due_date >= start_date)
);
create index if not exists projects_client_idx on public.projects (client_id);
create index if not exists projects_status_idx on public.projects (status);
create index if not exists projects_service_idx on public.projects (service_id);
create index if not exists projects_template_idx on public.projects (template_id);

create table if not exists public.project_tasks (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  done        boolean not null default false,
  due_date    date,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists project_tasks_project_idx on public.project_tasks (project_id);

create table if not exists public.project_activities (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  kind         text not null default 'nota' check (kind in ('nota', 'estado', 'pago', 'entrega', 'reunion')),
  description  text not null check (char_length(description) between 1 and 2000),
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
create index if not exists project_activities_project_idx on public.project_activities (project_id, created_at desc);

-- Registrar automáticamente los cambios de estado de un proyecto
create or replace function public.log_project_status()
returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status then
    insert into public.project_activities (project_id, kind, description)
    values (new.id, 'estado', format('Estado: %s → %s', old.status, new.status));
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Cotizaciones
-- ---------------------------------------------------------------------
create table if not exists public.quotations (
  id           uuid primary key default gen_random_uuid(),
  number       int generated by default as identity unique,
  client_id    uuid not null references public.clients (id) on delete restrict,
  project_id   uuid references public.projects (id) on delete set null,
  title        text not null check (char_length(title) between 2 and 160),
  status       text not null default 'borrador' check (status in ('borrador', 'enviada', 'aceptada', 'rechazada', 'vencida')),
  issue_date   date not null default current_date,
  valid_until  date not null default (current_date + 15),
  discount     numeric(12,2) not null default 0 check (discount >= 0),
  notes        text,
  terms        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint quotations_dates_chk check (valid_until >= issue_date)
);
create index if not exists quotations_client_idx on public.quotations (client_id);
create index if not exists quotations_project_idx on public.quotations (project_id);
create index if not exists quotations_status_idx on public.quotations (status);

create table if not exists public.quotation_items (
  id            uuid primary key default gen_random_uuid(),
  quotation_id  uuid not null references public.quotations (id) on delete cascade,
  description   text not null check (char_length(description) between 1 and 300),
  quantity      numeric(10,2) not null default 1 check (quantity > 0),
  unit_price    numeric(12,2) not null default 0 check (unit_price >= 0),
  sort_order    int not null default 0
);
create index if not exists quotation_items_quotation_idx on public.quotation_items (quotation_id);

-- ---------------------------------------------------------------------
-- Finanzas: ingresos (cobros reales) y gastos
-- Lo PENDIENTE no es un ingreso: se calcula en project_balances.
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id           uuid primary key default gen_random_uuid(),
  type         text not null check (type in ('ingreso', 'gasto')),
  amount       numeric(12,2) not null check (amount > 0),
  date         date not null default current_date,
  category     text not null default 'general',
  description  text,
  method       text check (method in ('efectivo', 'transferencia', 'tarjeta', 'otro')),
  reference    text,
  project_id   uuid references public.projects (id) on delete set null,
  client_id    uuid references public.clients (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists transactions_date_idx on public.transactions (date desc);
create index if not exists transactions_project_idx on public.transactions (project_id);
create index if not exists transactions_client_idx on public.transactions (client_id);
create index if not exists transactions_type_date_idx on public.transactions (type, date);

-- ---------------------------------------------------------------------
-- Mantenimiento
-- ---------------------------------------------------------------------
create table if not exists public.maintenance_contracts (
  id           uuid primary key default gen_random_uuid(),
  client_id    uuid not null references public.clients (id) on delete restrict,
  project_id   uuid references public.projects (id) on delete set null,
  plan         text not null check (plan in ('esencial', 'negocio', 'premium')),
  monthly_fee  numeric(12,2) not null check (monthly_fee >= 0),
  billing_day  int not null default 1 check (billing_day between 1 and 28),
  start_date   date not null default current_date,
  end_date     date,
  status       text not null default 'activo' check (status in ('activo', 'pausado', 'cancelado')),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint maintenance_dates_chk check (end_date is null or end_date >= start_date)
);
create index if not exists maintenance_client_idx on public.maintenance_contracts (client_id);
create index if not exists maintenance_project_idx on public.maintenance_contracts (project_id);
create index if not exists maintenance_status_idx on public.maintenance_contracts (status);

-- ---------------------------------------------------------------------
-- Solicitudes desde la web (formulario de contacto y cotizador)
-- ---------------------------------------------------------------------
create table if not exists public.leads (
  id             uuid primary key default gen_random_uuid(),
  request_id     text not null unique check (char_length(request_id) between 8 and 64),
  source         text not null check (source in ('contacto', 'cotizador', 'plantilla')),
  name           text not null check (char_length(name) between 2 and 120),
  phone          text not null check (char_length(phone) between 7 and 25),
  email          text check (email is null or char_length(email) <= 160),
  business_type  text check (business_type is null or char_length(business_type) <= 120),
  message        text check (message is null or char_length(message) <= 3000),
  estimate_min   numeric(12,2) check (estimate_min is null or estimate_min >= 0),
  estimate_max   numeric(12,2) check (estimate_max is null or estimate_max >= 0),
  payload        jsonb check (payload is null or pg_column_size(payload) <= 16000),
  status         text not null default 'nuevo' check (status in ('nuevo', 'contactado', 'convertido', 'descartado')),
  client_id      uuid references public.clients (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index if not exists leads_status_created_idx on public.leads (status, created_at desc);
create index if not exists leads_client_idx on public.leads (client_id);

-- ---------------------------------------------------------------------
-- Configuración (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  id                   smallint primary key default 1 check (id = 1),
  business_name        text not null default 'Bryan Jiménez | Web Studio',
  owner_name           text,
  whatsapp             text,
  email                text,
  address              text,
  currency             text not null default 'DOP',
  quote_validity_days  int not null default 15 check (quote_validity_days between 1 and 120),
  quote_terms          text,
  payment_info         text,
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','services','templates','clients','projects','project_tasks',
                           'quotations','transactions','maintenance_contracts','leads','settings']
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

drop trigger if exists log_status on public.projects;
create trigger log_status after update of status on public.projects
  for each row execute function public.log_project_status();

-- ---------------------------------------------------------------------
-- Vistas de cálculo (respetan RLS del usuario que consulta)
-- ---------------------------------------------------------------------
create or replace view public.project_balances with (security_invoker = true) as
select
  p.id as project_id,
  p.name,
  p.client_id,
  p.status,
  p.agreed_amount,
  coalesce(sum(t.amount) filter (where t.type = 'ingreso'), 0) as paid,
  coalesce(sum(t.amount) filter (where t.type = 'gasto'), 0)   as expenses,
  greatest(p.agreed_amount - coalesce(sum(t.amount) filter (where t.type = 'ingreso'), 0), 0) as pending,
  coalesce(sum(t.amount) filter (where t.type = 'ingreso'), 0)
    - coalesce(sum(t.amount) filter (where t.type = 'gasto'), 0) as profit
from public.projects p
left join public.transactions t on t.project_id = p.id
group by p.id;

create or replace view public.quotation_totals with (security_invoker = true) as
select
  q.id as quotation_id,
  coalesce(sum(i.quantity * i.unit_price), 0)::numeric(12,2) as subtotal,
  q.discount,
  greatest(coalesce(sum(i.quantity * i.unit_price), 0) - q.discount, 0)::numeric(12,2) as total
from public.quotations q
left join public.quotation_items i on i.quotation_id = q.id
group by q.id;

-- ---------------------------------------------------------------------
-- Seguridad: Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.services              enable row level security;
alter table public.service_features      enable row level security;
alter table public.templates             enable row level security;
alter table public.clients               enable row level security;
alter table public.projects              enable row level security;
alter table public.project_tasks         enable row level security;
alter table public.project_activities    enable row level security;
alter table public.quotations            enable row level security;
alter table public.quotation_items       enable row level security;
alter table public.transactions          enable row level security;
alter table public.maintenance_contracts enable row level security;
alter table public.leads                 enable row level security;
alter table public.settings              enable row level security;

-- Perfiles: cada usuario ve el suyo; el admin ve y gestiona todos.
-- Nadie puede cambiarse el rol a sí mismo desde el navegador (solo admin).
drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Tablas de gestión: acceso total solo para administradores
do $$
declare t text;
begin
  foreach t in array array['services','service_features','templates','clients','projects','project_tasks',
                           'project_activities','quotations','quotation_items','transactions',
                           'maintenance_contracts','settings']
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Leads: el público SOLO puede insertar (no leer, ni editar, ni borrar)
drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads for insert to anon, authenticated
  with check (status = 'nuevo' and client_id is null);
drop policy if exists leads_admin_all on public.leads;
create policy leads_admin_all on public.leads for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- El rol anónimo no necesita nada más que insertar leads
revoke all on all tables in schema public from anon;
grant insert on public.leads to anon;
