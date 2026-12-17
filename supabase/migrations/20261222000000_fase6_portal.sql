-- =====================================================================
-- Fase 6 · Portal privado del cliente
--
-- Principios:
--   * Una cuenta con rol 'cliente' está vinculada a UN cliente (profiles.client_id).
--     Solo quien tiene usuarios.administrar vincula o desvincula; el cliente no
--     puede cambiarse de empresa (ni editar su perfil, que ya era solo de admins).
--   * El cliente NO lee tablas: su rol no tiene permisos y todas las políticas RLS
--     del panel lo dejan fuera. Lo que ve llega por funciones portal_* que filtran
--     por my_client_id() y devuelven solo lo que el cliente debe ver: sin notas
--     internas, costos, márgenes, repositorios, tareas ni datos de otros clientes.
--   * Cotizaciones: se responden en la página pública por token (fase 3).
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Vínculo cuenta → cliente
-- ---------------------------------------------------------------------
alter table public.profiles add column if not exists client_id uuid references public.clients (id) on delete set null;
create index if not exists profiles_client_idx on public.profiles (client_id);

-- Al dejar de ser 'cliente', la cuenta pierde el vínculo
create or replace function public.clear_profile_client()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from 'cliente' then
    new.client_id := null;
  end if;
  return new;
end $$;
drop trigger if exists clear_profile_client on public.profiles;
create trigger clear_profile_client before insert or update of role, client_id on public.profiles
  for each row execute function public.clear_profile_client();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_client_role_chk') then
    alter table public.profiles add constraint profiles_client_role_chk check (client_id is null or role = 'cliente');
  end if;
end $$;

-- Solo quien administra usuarios cambia el vínculo (SQL Editor, sin sesión, también)
create or replace function public.guard_profile_client()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.client_id is distinct from old.client_id and (select auth.uid()) is not null
     and not public.has_permission('usuarios.administrar') then
    raise exception 'No tienes permiso para vincular cuentas a clientes' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_profile_client() from public, anon, authenticated;
drop trigger if exists guard_profile_client on public.profiles;
create trigger guard_profile_client before update of client_id on public.profiles
  for each row execute function public.guard_profile_client();

-- Cliente de la sesión actual (null si no es una cuenta de cliente vinculada)
create or replace function public.my_client_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select client_id from public.profiles where id = (select auth.uid()) and role = 'cliente'
$$;
revoke all on function public.my_client_id() from public, anon;
grant execute on function public.my_client_id() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Gestión del acceso (panel)
-- ---------------------------------------------------------------------
create or replace function public.link_client_user(p_user uuid, p_client uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text;
begin
  if not public.has_permission('usuarios.administrar') then
    raise exception 'No tienes permiso para dar acceso al portal' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'No puedes convertir tu propia cuenta en cuenta de cliente' using errcode = '22023';
  end if;
  select role into v_role from public.profiles where id = p_user;
  if not found then raise exception 'La cuenta no existe' using errcode = 'P0002'; end if;
  -- Solo cuentas pendientes o de cliente: nunca se rebaja a alguien del equipo por error
  if v_role not in ('viewer', 'cliente') then
    raise exception 'Esa cuenta pertenece al equipo. Solo se vinculan cuentas pendientes o de clientes.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.clients where id = p_client) then
    raise exception 'El cliente no existe' using errcode = 'P0002';
  end if;
  update public.profiles set role = 'cliente', client_id = p_client where id = p_user;
end $$;
revoke all on function public.link_client_user(uuid, uuid) from public, anon;
grant execute on function public.link_client_user(uuid, uuid) to authenticated;

create or replace function public.unlink_client_user(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('usuarios.administrar') then
    raise exception 'No tienes permiso para quitar el acceso al portal' using errcode = '42501';
  end if;
  update public.profiles set role = 'viewer', client_id = null where id = p_user and role = 'cliente';
  if not found then raise exception 'Esa cuenta no es de cliente' using errcode = '22023'; end if;
end $$;
revoke all on function public.unlink_client_user(uuid) from public, anon;
grant execute on function public.unlink_client_user(uuid) to authenticated;

-- Cuentas con acceso al portal de un cliente (con correo: requiere usuarios.ver)
create or replace function public.client_portal_users(p_client uuid)
returns table (id uuid, full_name text, email text, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('usuarios.ver') then
    raise exception 'No tienes permiso para ver usuarios' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, u.email::text, u.last_sign_in_at
    from public.profiles p join auth.users u on u.id = p.id
    where p.client_id = p_client and p.role = 'cliente'
    order by p.created_at;
end $$;
revoke all on function public.client_portal_users(uuid) from public, anon;
grant execute on function public.client_portal_users(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Lo que ve el cliente
-- ---------------------------------------------------------------------
create or replace function public.portal_client()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := public.my_client_id();
begin
  if v is null then
    raise exception 'Tu cuenta todavía no está vinculada a un cliente. Escríbenos para activarla.' using errcode = '42501';
  end if;
  return v;
end $$;
revoke all on function public.portal_client() from public, anon, authenticated;

create or replace function public.portal_overview()
returns jsonb language plpgsql stable security definer
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare v_client uuid := public.portal_client();
begin
  return jsonb_build_object(
    'client', (select jsonb_build_object('name', c.name, 'business_name', c.business_name) from public.clients c where c.id = v_client),
    'business', (select jsonb_build_object('name', s.business_name, 'whatsapp', s.whatsapp, 'email', s.email, 'payment_info', s.payment_info)
                 from public.settings s where s.id = 1),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'name', p.name, 'status', p.status, 'start_date', p.start_date, 'due_date', p.due_date,
               'site_url', p.site_url, 'percent', pr.percent, 'tasks_total', pr.tasks_total, 'tasks_done', pr.tasks_done)
             order by p.created_at desc)
      from public.projects p left join public.project_progress pr on pr.project_id = p.id
      where p.client_id = v_client and p.status <> 'cancelado'), '[]'::jsonb),
    'quotations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'number', q.number, 'title', q.title, 'status', q.status, 'issue_date', q.issue_date,
               'valid_until', q.valid_until, 'total', t.total, 'token', q.public_token)
             order by q.number desc)
      from public.quotations q join public.quotation_totals t on t.quotation_id = q.id
      where q.client_id = v_client and q.status in ('enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'convertida')), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.invoice_id, 'number', s.number, 'title', s.title, 'issue_date', s.issue_date, 'due_date', s.due_date,
               'total', s.total, 'paid', s.paid, 'balance', s.balance, 'payment_status', s.payment_status, 'days_overdue', s.days_overdue)
             order by s.number desc)
      from public.invoice_summary s where s.client_id = v_client and s.status = 'emitida'), '[]'::jsonb),
    'subscriptions', coalesce((
      select jsonb_agg(jsonb_build_object('plan', m.plan, 'monthly_fee', m.monthly_fee, 'status', m.status,
               'billing_day', m.billing_day, 'start_date', m.start_date) order by m.start_date desc)
      from public.maintenance_contracts m where m.client_id = v_client and m.status <> 'cancelado'), '[]'::jsonb),
    'balance', coalesce((select sum(s.balance) from public.invoice_summary s where s.client_id = v_client and s.status = 'emitida'), 0)
  );
end $$;
revoke all on function public.portal_overview() from public, anon;
grant execute on function public.portal_overview() to authenticated;

create or replace function public.portal_project(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_client uuid := public.portal_client();
  p public.projects;
begin
  select * into p from public.projects where id = p_id and client_id = v_client;
  if not found then
    raise exception 'Proyecto no encontrado' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'id', p.id, 'name', p.name, 'status', p.status, 'start_date', p.start_date, 'due_date', p.due_date, 'site_url', p.site_url,
    'progress', (select jsonb_build_object('percent', pr.percent, 'tasks_total', pr.tasks_total, 'tasks_done', pr.tasks_done)
                 from public.project_progress pr where pr.project_id = p.id),
    -- Solo hitos visibles para el cliente: cambios de estado y entregas (nunca notas internas)
    'timeline', coalesce((
      select jsonb_agg(jsonb_build_object('kind', a.kind, 'description', a.description, 'created_at', a.created_at) order by a.created_at desc)
      from public.project_activities a where a.project_id = p.id and a.kind in ('estado', 'entrega')), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.invoice_id, 'number', s.number, 'title', s.title, 'total', s.total,
               'balance', s.balance, 'payment_status', s.payment_status) order by s.number desc)
      from public.invoice_summary s where s.project_id = p.id and s.client_id = v_client and s.status = 'emitida'), '[]'::jsonb)
  );
end $$;
revoke all on function public.portal_project(uuid) from public, anon;
grant execute on function public.portal_project(uuid) to authenticated;

create or replace function public.portal_invoice(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_client uuid := public.portal_client();
  i public.invoices;
begin
  select * into i from public.invoices where id = p_id and client_id = v_client and status = 'emitida';
  if not found then
    raise exception 'Factura no encontrada' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'id', i.id, 'number', i.number, 'title', i.title, 'status', i.status, 'issue_date', i.issue_date, 'due_date', i.due_date,
    'discount', i.discount, 'tax_rate', i.tax_rate, 'notes', i.notes, 'terms', i.terms,
    'clients', (select jsonb_build_object('name', c.name, 'business_name', c.business_name, 'phone', c.phone, 'email', c.email, 'rnc', c.rnc, 'address', c.address)
                from public.clients c where c.id = i.client_id),
    'invoice_items', coalesce((select jsonb_agg(jsonb_build_object('description', it.description, 'quantity', it.quantity, 'unit_price', it.unit_price,
                                 'taxable', it.taxable, 'unit', it.unit, 'sort_order', it.sort_order) order by it.sort_order)
                               from public.invoice_items it where it.invoice_id = i.id), '[]'::jsonb),
    'summary', (select jsonb_build_object('total', s.total, 'paid', s.paid, 'balance', s.balance, 'payment_status', s.payment_status, 'days_overdue', s.days_overdue)
                from public.invoice_summary s where s.invoice_id = i.id),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('date', t.date, 'amount', t.amount, 'method', t.method) order by t.date)
                          from public.transactions t where t.invoice_id = i.id and t.voided_at is null), '[]'::jsonb),
    'business', (select jsonb_build_object('business_name', s.business_name, 'owner_name', s.owner_name, 'whatsapp', s.whatsapp,
                          'email', s.email, 'address', s.address, 'payment_info', s.payment_info) from public.settings s where s.id = 1)
  );
end $$;
revoke all on function public.portal_invoice(uuid) from public, anon;
grant execute on function public.portal_invoice(uuid) to authenticated;
