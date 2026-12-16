-- =====================================================================
-- FASE 2 · CRM
-- ---------------------------------------------------------------------
-- Aditiva e idempotente. Requiere las migraciones de la fase 1.
--   1. clients: tipo (persona/empresa), RNC o cédula, responsable, web, dirección
--   2. leads: responsable y motivo de descarte
--   3. contacts: personas de contacto de cada cliente (una principal)
--   4. tags + client_tags: etiquetas
--   5. opportunities: oportunidades comerciales por etapa (embudo)
--   6. activities: llamadas, mensajes, reuniones, notas y recordatorios
--   7. convert_lead(): solicitud → cliente en UNA transacción, sin duplicar
--      (reutiliza el cliente si ya existe con el mismo teléfono o correo)
--      team_members(): nombres del equipo para asignar responsables
--   8. RLS por permiso: crm.ver / crm.crear / crm.editar / crm.eliminar
--      (antes: solo administradores). El público sigue pudiendo solo
--      insertar solicitudes.
--   9. dashboard_summary(): añade embudo abierto y seguimientos vencidos
-- =====================================================================

-- ---------------------------------------------------------------------
-- Utilidad: teléfono normalizado (últimos 10 dígitos) para detectar duplicados
-- ---------------------------------------------------------------------
create or replace function public.phone_digits(p text)
returns text language sql immutable set search_path = '' as $$
  select nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10), '');
$$;

-- ---------------------------------------------------------------------
-- 1. Clientes
-- ---------------------------------------------------------------------
alter table public.clients add column if not exists kind text not null default 'persona';
alter table public.clients add column if not exists rnc text;
alter table public.clients add column if not exists owner_id uuid references public.profiles (id) on delete set null;
alter table public.clients add column if not exists website text;
alter table public.clients add column if not exists address text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clients_kind_chk') then
    alter table public.clients add constraint clients_kind_chk check (kind in ('persona', 'empresa'));
  end if;
  -- RNC (9 dígitos) o cédula (11 dígitos), solo números
  if not exists (select 1 from pg_constraint where conname = 'clients_rnc_chk') then
    alter table public.clients add constraint clients_rnc_chk check (rnc is null or rnc ~ '^([0-9]{9}|[0-9]{11})$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'clients_website_chk') then
    alter table public.clients add constraint clients_website_chk check (website is null or char_length(website) <= 300);
  end if;
end $$;
create index if not exists clients_owner_idx on public.clients (owner_id);
create index if not exists clients_phone_digits_idx on public.clients (public.phone_digits(phone));
create index if not exists clients_email_lower_idx on public.clients (lower(email));
create unique index if not exists clients_rnc_uniq on public.clients (rnc) where rnc is not null;

-- ---------------------------------------------------------------------
-- 2. Solicitudes (leads)
-- ---------------------------------------------------------------------
alter table public.leads add column if not exists assigned_to uuid references public.profiles (id) on delete set null;
alter table public.leads add column if not exists lost_reason text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leads_lost_reason_chk') then
    alter table public.leads add constraint leads_lost_reason_chk check (lost_reason is null or char_length(lost_reason) <= 300);
  end if;
end $$;
create index if not exists leads_assigned_idx on public.leads (assigned_to);

-- ---------------------------------------------------------------------
-- 3. Contactos
-- ---------------------------------------------------------------------
create table if not exists public.contacts (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 120),
  position    text check (char_length(position) <= 80),
  phone       text check (char_length(phone) <= 25),
  email       text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  is_primary  boolean not null default false,
  notes       text check (char_length(notes) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists contacts_client_idx on public.contacts (client_id);
create unique index if not exists contacts_one_primary on public.contacts (client_id) where is_primary;

-- ---------------------------------------------------------------------
-- 4. Etiquetas
-- ---------------------------------------------------------------------
create table if not exists public.tags (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  color       text not null default 'gris' check (color in ('gris', 'azul', 'verde', 'ambar', 'rojo', 'violeta')),
  created_at  timestamptz not null default now()
);
create unique index if not exists tags_name_uniq on public.tags (lower(name));

create table if not exists public.client_tags (
  client_id  uuid not null references public.clients (id) on delete cascade,
  tag_id     uuid not null references public.tags (id) on delete cascade,
  primary key (client_id, tag_id)
);
create index if not exists client_tags_tag_idx on public.client_tags (tag_id);

-- ---------------------------------------------------------------------
-- 5. Oportunidades
-- ---------------------------------------------------------------------
create table if not exists public.opportunities (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 2 and 160),
  client_id       uuid references public.clients (id) on delete restrict,
  lead_id         uuid references public.leads (id) on delete set null,
  stage           text not null default 'nuevo' check (stage in ('nuevo', 'calificado', 'propuesta', 'negociacion', 'ganada', 'perdida')),
  value           numeric(12,2) not null default 0 check (value >= 0),
  probability     smallint not null default 10 check (probability between 0 and 100),
  expected_close  date,
  owner_id        uuid references public.profiles (id) on delete set null,
  source          text check (char_length(source) <= 80),
  lost_reason     text check (char_length(lost_reason) <= 300),
  notes           text check (char_length(notes) <= 4000),
  closed_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint opportunities_party_chk check (client_id is not null or lead_id is not null),
  -- Una oportunidad perdida debe decir por qué
  constraint opportunities_lost_chk check (stage <> 'perdida' or char_length(btrim(coalesce(lost_reason, ''))) >= 3)
);
create index if not exists opportunities_stage_idx on public.opportunities (stage);
create index if not exists opportunities_client_idx on public.opportunities (client_id);
create index if not exists opportunities_lead_idx on public.opportunities (lead_id);
create index if not exists opportunities_owner_idx on public.opportunities (owner_id);

-- Fecha de cierre automática al ganar o perder; se borra si se reabre
create or replace function public.set_opportunity_closed_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.stage in ('ganada', 'perdida') then
    if tg_op = 'INSERT' or old.stage is distinct from new.stage then new.closed_at := now(); end if;
  else
    new.closed_at := null;
    new.lost_reason := null;
  end if;
  if new.stage = 'ganada' then new.probability := 100; elsif new.stage = 'perdida' then new.probability := 0; end if;
  return new;
end $$;
revoke all on function public.set_opportunity_closed_at() from public, anon, authenticated;
drop trigger if exists set_closed_at on public.opportunities;
create trigger set_closed_at before insert or update of stage on public.opportunities
  for each row execute function public.set_opportunity_closed_at();

-- ---------------------------------------------------------------------
-- 6. Actividades y recordatorios
-- ---------------------------------------------------------------------
create table if not exists public.activities (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null default 'nota' check (kind in ('llamada', 'whatsapp', 'correo', 'reunion', 'nota', 'tarea')),
  subject         text not null check (char_length(subject) between 2 and 200),
  notes           text check (char_length(notes) <= 4000),
  due_at          timestamptz,   -- con fecha = recordatorio / seguimiento
  done_at         timestamptz,
  client_id       uuid references public.clients (id) on delete cascade,
  lead_id         uuid references public.leads (id) on delete cascade,
  opportunity_id  uuid references public.opportunities (id) on delete cascade,
  owner_id        uuid references public.profiles (id) on delete set null default auth.uid(),
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint activities_target_chk check (client_id is not null or lead_id is not null or opportunity_id is not null)
);
create index if not exists activities_client_idx on public.activities (client_id, created_at desc);
create index if not exists activities_lead_idx on public.activities (lead_id);
create index if not exists activities_opportunity_idx on public.activities (opportunity_id);
create index if not exists activities_owner_idx on public.activities (owner_id);
create index if not exists activities_created_by_idx on public.activities (created_by);
create index if not exists activities_pending_idx on public.activities (due_at) where done_at is null and due_at is not null;

-- updated_at en las tablas nuevas
do $$
declare t text;
begin
  foreach t in array array['contacts', 'opportunities', 'activities'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Bitácora: oportunidades (dinero y etapas) y solicitudes (asignación, descarte, conversión)
do $$
declare t text;
begin
  foreach t in array array['opportunities', 'leads', 'contacts'] loop
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 7. Convertir una solicitud en cliente (una sola transacción)
--    * Si la solicitud ya se convirtió: devuelve el mismo cliente (idempotente).
--    * Si existe un cliente con el mismo teléfono o correo: lo reutiliza.
--    * Si no: crea el cliente y su contacto principal.
--    * Opcional: crea una oportunidad en «calificado» con el estimado de la web.
-- ---------------------------------------------------------------------
create or replace function public.convert_lead(p_lead uuid, p_create_opportunity boolean default true)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  l public.leads;
  v_client uuid;
  v_matched text;
  v_opp uuid;
begin
  if not (public.has_permission('crm.editar') and public.has_permission('crm.crear')) then
    raise exception 'No tienes permiso para convertir solicitudes' using errcode = '42501';
  end if;

  select * into l from public.leads where id = p_lead for update;
  if not found then
    raise exception 'La solicitud no existe' using errcode = 'P0002';
  end if;

  if l.status = 'convertido' and l.client_id is not null then
    return jsonb_build_object('client_id', l.client_id, 'created', false, 'matched_by', 'ya_convertida', 'opportunity_id', null);
  end if;

  -- ¿Ya existe el cliente?
  select c.id, case when public.phone_digits(c.phone) = public.phone_digits(l.phone) then 'telefono' else 'correo' end
    into v_client, v_matched
  from public.clients c
  where (public.phone_digits(l.phone) is not null and public.phone_digits(c.phone) = public.phone_digits(l.phone))
     or (nullif(btrim(l.email), '') is not null and lower(c.email) = lower(btrim(l.email)))
  order by c.created_at
  limit 1;

  if v_client is null then
    insert into public.clients (name, phone, email, business_type, source, status, owner_id, notes)
    values (
      l.name, l.phone, nullif(btrim(l.email), ''), l.business_type,
      case l.source when 'cotizador' then 'Cotizador web' when 'contacto' then 'Formulario de contacto' when 'plantilla' then 'Plantilla' else l.source end,
      'prospecto', coalesce(l.assigned_to, (select auth.uid())), left(l.message, 2000)
    )
    returning id into v_client;
    insert into public.contacts (client_id, name, phone, email, is_primary)
    values (v_client, l.name, l.phone, nullif(btrim(l.email), ''), true);
  end if;

  if p_create_opportunity then
    insert into public.opportunities (title, client_id, lead_id, stage, value, probability, owner_id, source, notes)
    values (
      left(coalesce(nullif(l.business_type, ''), 'Proyecto web') || ' · ' || l.name, 160),
      v_client, l.id, 'calificado', coalesce(l.estimate_min, 0), 25,
      coalesce(l.assigned_to, (select auth.uid())), l.source,
      case when l.estimate_min is not null then format('Estimado del cotizador: %s – %s', l.estimate_min, coalesce(l.estimate_max, l.estimate_min)) end
    )
    returning id into v_opp;
  end if;

  update public.leads set status = 'convertido', client_id = v_client where id = l.id;

  return jsonb_build_object('client_id', v_client, 'created', v_matched is null, 'matched_by', v_matched, 'opportunity_id', v_opp);
end $$;
revoke all on function public.convert_lead(uuid, boolean) from public, anon;
grant execute on function public.convert_lead(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 7b. Equipo para asignar responsables. Solo nombre e id (sin correo ni rol)
--     de los usuarios internos con rol asignado; lo puede pedir cualquier
--     miembro interno del equipo, no una cuenta pendiente ni un cliente.
-- ---------------------------------------------------------------------
create or replace function public.team_members()
returns table (id uuid, name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p join public.roles r on r.code = p.role
                 where p.id = (select auth.uid()) and r.is_internal and p.role not in ('viewer', 'staff')) then
    raise exception 'Solo para el equipo' using errcode = '42501';
  end if;
  return query
    select p.id, coalesce(nullif(btrim(p.full_name), ''), split_part(u.email::text, '@', 1))
    from public.profiles p
    join public.roles r on r.code = p.role
    join auth.users u on u.id = p.id
    where r.is_internal and p.role not in ('viewer', 'staff')
    order by 2;
end $$;
revoke all on function public.team_members() from public, anon;
grant execute on function public.team_members() to authenticated;

-- ---------------------------------------------------------------------
-- 8. RLS del CRM por permiso
-- ---------------------------------------------------------------------
alter table public.contacts      enable row level security;
alter table public.tags          enable row level security;
alter table public.client_tags   enable row level security;
alter table public.opportunities enable row level security;
alter table public.activities    enable row level security;

do $$
declare t text;
begin
  foreach t in array array['clients', 'contacts', 'tags', 'opportunities', 'activities'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists crm_select on public.%I', t);
    execute format('drop policy if exists crm_insert on public.%I', t);
    execute format('drop policy if exists crm_update on public.%I', t);
    execute format('drop policy if exists crm_delete on public.%I', t);
    execute format('create policy crm_select on public.%I for select to authenticated using ((select public.has_permission(''crm.ver'')))', t);
    execute format('create policy crm_insert on public.%I for insert to authenticated with check ((select public.has_permission(''crm.crear'')))', t);
    execute format('create policy crm_update on public.%I for update to authenticated using ((select public.has_permission(''crm.editar''))) with check ((select public.has_permission(''crm.editar'')))', t);
    execute format('create policy crm_delete on public.%I for delete to authenticated using ((select public.has_permission(''crm.eliminar'')))', t);
  end loop;
end $$;

-- Etiquetar o quitar una etiqueta a un cliente es editar al cliente
drop policy if exists crm_select on public.client_tags;
drop policy if exists crm_insert on public.client_tags;
drop policy if exists crm_delete on public.client_tags;
create policy crm_select on public.client_tags for select to authenticated using ((select public.has_permission('crm.ver')));
create policy crm_insert on public.client_tags for insert to authenticated with check ((select public.has_permission('crm.editar')));
create policy crm_delete on public.client_tags for delete to authenticated using ((select public.has_permission('crm.editar')));

-- Solicitudes: el público solo inserta (política existente leads_public_insert);
-- el equipo lee, edita y borra según su permiso
drop policy if exists leads_admin_select on public.leads;
drop policy if exists leads_admin_update on public.leads;
drop policy if exists leads_admin_delete on public.leads;
drop policy if exists leads_crm_select on public.leads;
drop policy if exists leads_crm_update on public.leads;
drop policy if exists leads_crm_delete on public.leads;
create policy leads_crm_select on public.leads for select to authenticated using ((select public.has_permission('crm.ver')));
create policy leads_crm_update on public.leads for update to authenticated
  using ((select public.has_permission('crm.editar'))) with check ((select public.has_permission('crm.editar')));
create policy leads_crm_delete on public.leads for delete to authenticated using ((select public.has_permission('crm.eliminar')));

revoke all on public.contacts, public.tags, public.client_tags, public.opportunities, public.activities from anon;

-- ---------------------------------------------------------------------
-- 9. Resumen del dashboard: + embudo abierto y seguimientos vencidos
--    (misma firma; cada cifra respeta RLS del usuario)
-- ---------------------------------------------------------------------
create or replace function public.dashboard_summary(p_from date, p_to date)
returns jsonb language plpgsql stable security invoker
  set search_path = ''
  set timezone = 'America/Santo_Domingo'  -- días y "hoy" en hora de RD, no en UTC
as $$
declare
  v_from timestamptz;
  v_to   timestamptz;
  v jsonb;
begin
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Rango de fechas no válido' using errcode = '22023';
  end if;
  if p_to - p_from > 1100 then
    raise exception 'El rango máximo es de 3 años' using errcode = '22023';
  end if;
  if not public.has_permission('dashboard.ver') then
    raise exception 'No tienes permiso para ver el dashboard' using errcode = '42501';
  end if;
  v_from := p_from::timestamptz;
  v_to   := (p_to + 1)::timestamptz;

  select jsonb_build_object(
    'income',          coalesce((select sum(amount) from public.transactions where type = 'ingreso' and date between p_from and p_to), 0),
    'expenses',        coalesce((select sum(amount) from public.transactions where type = 'gasto'   and date between p_from and p_to), 0),
    'sales',           coalesce((select sum(t.total) from public.quotations q join public.quotation_totals t on t.quotation_id = q.id
                                  where q.accepted_at >= v_from and q.accepted_at < v_to), 0),
    'quotes_sent',     (select count(*) from public.quotations where sent_at >= v_from and sent_at < v_to),
    'quotes_accepted', (select count(*) from public.quotations where accepted_at >= v_from and accepted_at < v_to),
    'quotes_open',     (select count(*) from public.quotations where status = 'enviada' and valid_until >= current_date),
    'new_clients',     (select count(*) from public.clients where created_at >= v_from and created_at < v_to),
    'new_leads',       (select count(*) from public.leads where created_at >= v_from and created_at < v_to),
    'leads_pending',   (select count(*) from public.leads where status = 'nuevo'),
    'receivable',      coalesce((select sum(pending) from public.project_balances where status <> 'cancelado'), 0),
    'active_projects', (select count(*) from public.projects
                         where status in ('pendiente_anticipo', 'en_diseno', 'en_desarrollo', 'en_revision', 'en_pruebas')),
    'late_projects',   (select count(*) from public.projects
                         where status in ('pendiente_anticipo', 'en_diseno', 'en_desarrollo', 'en_revision', 'en_pruebas')
                           and due_date < current_date),
    'active_subscriptions', (select count(*) from public.maintenance_contracts where status = 'activo'),
    'mrr',             coalesce((select sum(monthly_fee) from public.maintenance_contracts where status = 'activo'), 0),
    'pipeline_open',   coalesce((select sum(value) from public.opportunities where stage not in ('ganada', 'perdida')), 0),
    'pipeline_weighted', coalesce((select sum(value * probability / 100.0) from public.opportunities where stage not in ('ganada', 'perdida')), 0),
    'pipeline_count',  (select count(*) from public.opportunities where stage not in ('ganada', 'perdida')),
    'opps_won',        (select count(*) from public.opportunities where stage = 'ganada' and closed_at >= v_from and closed_at < v_to),
    'opps_lost',       (select count(*) from public.opportunities where stage = 'perdida' and closed_at >= v_from and closed_at < v_to),
    'followups_overdue', (select count(*) from public.activities where done_at is null and due_at < now()),
    'followups_today', (select count(*) from public.activities where done_at is null and due_at >= current_date::timestamptz and due_at < (current_date + 1)::timestamptz),
    'monthly', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'income', coalesce(i, 0), 'expenses', coalesce(e, 0)) order by m)
      from (
        select m,
          (select sum(amount) from public.transactions where type = 'ingreso' and date >= m and date < m + interval '1 month') i,
          (select sum(amount) from public.transactions where type = 'gasto'   and date >= m and date < m + interval '1 month') e
        -- Al menos los últimos 6 meses hasta p_to, para que el gráfico tenga tendencia
        from generate_series(least(date_trunc('month', p_from), date_trunc('month', p_to) - interval '5 months'),
                             date_trunc('month', p_to), interval '1 month') as m
      ) s
    ), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.dashboard_summary(date, date) from public, anon;
grant execute on function public.dashboard_summary(date, date) to authenticated;
