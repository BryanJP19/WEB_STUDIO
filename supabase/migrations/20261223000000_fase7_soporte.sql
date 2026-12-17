-- =====================================================================
-- Fase 7 · Mantenimiento, suscripciones y soporte
--
-- Principios:
--   * Contratos de mantenimiento con permisos por rol (suscripciones.*).
--   * Facturación mensual: una factura por contrato y mes (índice único). Repetir
--     «facturar el mes» no duplica; la factura sigue las reglas de la fase 4.
--   * Tickets de soporte con prioridad y plazo de respuesta (SLA) calculado por la
--     base. Mensajes al cliente y notas internas; el cliente nunca ve las notas.
--   * El cliente abre y responde sus tickets desde el portal con funciones portal_*
--     (no lee tablas, igual que en la fase 6).
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Contratos de mantenimiento: permisos por rol
-- ---------------------------------------------------------------------
drop policy if exists admin_all on public.maintenance_contracts;
drop policy if exists mc_select on public.maintenance_contracts;
drop policy if exists mc_insert on public.maintenance_contracts;
drop policy if exists mc_update on public.maintenance_contracts;
drop policy if exists mc_delete on public.maintenance_contracts;
create policy mc_select on public.maintenance_contracts for select to authenticated using ((select public.has_permission('suscripciones.ver')));
create policy mc_insert on public.maintenance_contracts for insert to authenticated with check ((select public.has_permission('suscripciones.crear')));
create policy mc_update on public.maintenance_contracts for update to authenticated
  using ((select public.has_permission('suscripciones.editar'))) with check ((select public.has_permission('suscripciones.editar')));
create policy mc_delete on public.maintenance_contracts for delete to authenticated using ((select public.has_permission('suscripciones.eliminar')));

-- ---------------------------------------------------------------------
-- 2. Factura mensual de mantenimiento
-- ---------------------------------------------------------------------
alter table public.invoices drop constraint if exists invoices_kind_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invoices_kind_chk') then
    alter table public.invoices add constraint invoices_kind_chk check (kind in ('manual', 'total', 'anticipo', 'resto', 'mantenimiento'));
  end if;
end $$;
alter table public.invoices add column if not exists maintenance_contract_id uuid references public.maintenance_contracts (id) on delete set null;
alter table public.invoices add column if not exists billing_period date;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invoices_period_chk') then
    alter table public.invoices add constraint invoices_period_chk check (
      (maintenance_contract_id is null) = (billing_period is null)
      and (billing_period is null or billing_period = date_trunc('month', billing_period)::date));
  end if;
end $$;
create unique index if not exists invoices_maintenance_period_uniq on public.invoices (maintenance_contract_id, billing_period)
  where status <> 'anulada' and maintenance_contract_id is not null;
create index if not exists invoices_maintenance_idx on public.invoices (maintenance_contract_id);

create or replace function public.month_name_es(p date)
returns text language sql immutable set search_path = '' as $$
  select (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from p)::int]
         || ' ' || extract(year from p)::int
$$;

-- Crea las facturas del mes para los contratos activos que aún no la tienen.
-- p_issue: además las emite. Devuelve cuántas creó.
create or replace function public.bill_maintenance(p_period date, p_issue boolean default false)
returns int language plpgsql security invoker
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare
  v_period date := date_trunc('month', coalesce(p_period, current_date))::date;
  v_end date;
  s public.settings;
  m record;
  v_inv uuid;
  v_due date;
  v_count int := 0;
  v_plan text;
begin
  if not public.has_permission('facturacion.crear') then
    raise exception 'No tienes permiso para crear facturas' using errcode = '42501';
  end if;
  if p_issue and not public.has_permission('facturacion.editar') then
    raise exception 'No tienes permiso para emitir facturas' using errcode = '42501';
  end if;
  if v_period > date_trunc('month', current_date)::date + interval '1 month' then
    raise exception 'Solo se factura el mes actual o el siguiente' using errcode = '22023';
  end if;
  v_end := (v_period + interval '1 month - 1 day')::date;
  select * into s from public.settings where id = 1;

  for m in
    select c.* from public.maintenance_contracts c
    where c.status = 'activo' and c.start_date <= v_end and (c.end_date is null or c.end_date >= v_period)
      and c.monthly_fee > 0
      and not exists (select 1 from public.invoices i where i.maintenance_contract_id = c.id and i.billing_period = v_period and i.status <> 'anulada')
    order by c.created_at
  loop
    v_plan := case m.plan when 'esencial' then 'Esencial' when 'negocio' then 'Negocio' when 'premium' then 'Premium' else m.plan end;
    v_due := greatest(v_period + (m.billing_day - 1), current_date);
    insert into public.invoices (client_id, project_id, kind, title, issue_date, due_date, tax_rate, terms, notes, maintenance_contract_id, billing_period)
    values (m.client_id, m.project_id, 'mantenimiento', left(format('Mantenimiento web · %s', public.month_name_es(v_period)), 160),
            current_date, v_due, coalesce(s.itbis_rate, 18), coalesce(s.invoice_terms, s.quote_terms),
            format('Plan %s de mantenimiento, %s.', v_plan, public.month_name_es(v_period)), m.id, v_period)
    returning id into v_inv;
    insert into public.invoice_items (invoice_id, description, quantity, unit_price, taxable, unit, sort_order)
    values (v_inv, format('Mantenimiento web · plan %s · %s', v_plan, public.month_name_es(v_period)), 1, m.monthly_fee, true, 'mes', 0);
    if p_issue then
      perform public.issue_invoice(v_inv);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function public.bill_maintenance(date, boolean) from public, anon;
grant execute on function public.bill_maintenance(date, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Tickets de soporte
-- ---------------------------------------------------------------------
create table if not exists public.support_tickets (
  id                 uuid primary key default gen_random_uuid(),
  number             int generated by default as identity unique,
  client_id          uuid not null references public.clients (id) on delete restrict,
  project_id         uuid references public.projects (id) on delete set null,
  contract_id        uuid references public.maintenance_contracts (id) on delete set null,
  subject            text not null check (char_length(subject) between 3 and 160),
  category           text not null default 'consulta' check (category in ('error', 'cambio', 'consulta', 'contenido', 'facturacion', 'otro')),
  priority           text not null default 'media' check (priority in ('baja', 'media', 'alta', 'urgente')),
  status             text not null default 'abierto' check (status in ('abierto', 'en_progreso', 'esperando_cliente', 'resuelto', 'cerrado')),
  channel            text not null default 'interno' check (channel in ('portal', 'whatsapp', 'correo', 'telefono', 'interno')),
  assignee_id        uuid references public.profiles (id) on delete set null,
  created_by         uuid references public.profiles (id) on delete set null default auth.uid(),
  sla_due_at         timestamptz,
  first_response_at  timestamptz,
  resolved_at        timestamptz,
  closed_at          timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists support_tickets_client_idx on public.support_tickets (client_id, updated_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets (status, sla_due_at);
create index if not exists support_tickets_assignee_idx on public.support_tickets (assignee_id);
create index if not exists support_tickets_project_idx on public.support_tickets (project_id);
create index if not exists support_tickets_contract_idx on public.support_tickets (contract_id);
create index if not exists support_tickets_created_by_idx on public.support_tickets (created_by);

create table if not exists public.support_messages (
  id           uuid primary key default gen_random_uuid(),
  ticket_id    uuid not null references public.support_tickets (id) on delete cascade,
  author_id    uuid references public.profiles (id) on delete set null default auth.uid(),
  from_client  boolean not null default false,
  internal     boolean not null default false,
  body         text not null check (char_length(body) between 1 and 4000),
  created_at   timestamptz not null default now(),
  constraint support_messages_internal_chk check (not (from_client and internal))
);
create index if not exists support_messages_ticket_idx on public.support_messages (ticket_id, created_at);
create index if not exists support_messages_author_idx on public.support_messages (author_id);

-- Plazo de respuesta por prioridad, fechas de resolución y cierre, responsable interno
create or replace function public.ticket_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.priority is distinct from old.priority then
    new.sla_due_at := new.created_at + case new.priority
      when 'urgente' then interval '4 hours' when 'alta' then interval '1 day'
      when 'media' then interval '3 days' else interval '5 days' end;
  end if;
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.resolved_at := case when new.status in ('resuelto', 'cerrado') then coalesce(case when tg_op = 'UPDATE' then old.resolved_at end, now()) end;
    new.closed_at := case when new.status = 'cerrado' then now() end;
  end if;
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.profiles p join public.roles r on r.code = p.role
                     where p.id = new.assignee_id and r.is_internal and p.role not in ('viewer', 'staff')) then
    raise exception 'El ticket solo se asigna a alguien del equipo' using errcode = '22023';
  end if;
  if new.project_id is not null and not exists (select 1 from public.projects where id = new.project_id and client_id = new.client_id) then
    raise exception 'El proyecto no es de este cliente' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.ticket_rules() from public, anon, authenticated;
drop trigger if exists ticket_rules on public.support_tickets;
create trigger ticket_rules before insert or update on public.support_tickets
  for each row execute function public.ticket_rules();
drop trigger if exists set_updated_at on public.support_tickets;
create trigger set_updated_at before update on public.support_tickets for each row execute function public.set_updated_at();
drop trigger if exists log_activity on public.support_tickets;
create trigger log_activity after insert or update or delete on public.support_tickets
  for each row execute function public.log_activity();

-- Cada mensaje: primera respuesta del equipo; si escribe el cliente, el ticket se reabre
create or replace function public.after_support_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.from_client then
    update public.support_tickets
       set status = case when status in ('esperando_cliente', 'resuelto') then 'abierto' else status end, updated_at = now()
     where id = new.ticket_id;
  else
    update public.support_tickets
       set first_response_at = case when new.internal then first_response_at else coalesce(first_response_at, now()) end, updated_at = now()
     where id = new.ticket_id;
  end if;
  return new;
end $$;
revoke all on function public.after_support_message() from public, anon, authenticated;
drop trigger if exists after_support_message on public.support_messages;
create trigger after_support_message after insert on public.support_messages
  for each row execute function public.after_support_message();

-- ---------------------------------------------------------------------
-- 4. Permisos (RLS) del panel
-- ---------------------------------------------------------------------
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists tk_select on public.support_tickets;
drop policy if exists tk_insert on public.support_tickets;
drop policy if exists tk_update on public.support_tickets;
drop policy if exists tk_delete on public.support_tickets;
create policy tk_select on public.support_tickets for select to authenticated using ((select public.has_permission('soporte.ver')));
create policy tk_insert on public.support_tickets for insert to authenticated with check ((select public.has_permission('soporte.crear')));
create policy tk_update on public.support_tickets for update to authenticated
  using ((select public.has_permission('soporte.editar'))) with check ((select public.has_permission('soporte.editar')));
create policy tk_delete on public.support_tickets for delete to authenticated using ((select public.has_permission('soporte.eliminar')));

drop policy if exists tm_select on public.support_messages;
drop policy if exists tm_insert on public.support_messages;
create policy tm_select on public.support_messages for select to authenticated using ((select public.has_permission('soporte.ver')));
-- El equipo escribe como sí mismo y nunca «como cliente»
create policy tm_insert on public.support_messages for insert to authenticated
  with check (((select public.has_permission('soporte.editar')) or (select public.has_permission('soporte.crear')))
              and not from_client and author_id = (select auth.uid()));
revoke update, delete, truncate on public.support_messages from anon, authenticated;
revoke all on public.support_tickets, public.support_messages from anon;

-- ---------------------------------------------------------------------
-- 5. Soporte desde el portal del cliente
-- ---------------------------------------------------------------------
create or replace function public.portal_create_ticket(p_subject text, p_description text, p_category text default 'consulta', p_project uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid := public.portal_client();
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_description, ''));
  v_id uuid;
begin
  if char_length(v_subject) < 3 or char_length(v_subject) > 160 then
    raise exception 'Escribe un asunto (de 3 a 160 caracteres)' using errcode = '22023';
  end if;
  if char_length(v_body) < 5 or char_length(v_body) > 4000 then
    raise exception 'Cuéntanos qué necesitas (de 5 a 4 000 caracteres)' using errcode = '22023';
  end if;
  if coalesce(p_category, 'consulta') not in ('error', 'cambio', 'consulta', 'contenido', 'facturacion', 'otro') then
    raise exception 'Tipo de solicitud no válido' using errcode = '22023';
  end if;
  if p_project is not null and not exists (select 1 from public.projects where id = p_project and client_id = v_client) then
    raise exception 'Proyecto no encontrado' using errcode = 'P0002';
  end if;
  -- Freno contra envíos masivos: como mucho 10 solicitudes abiertas a la vez
  if (select count(*) from public.support_tickets where client_id = v_client and status in ('abierto', 'en_progreso', 'esperando_cliente')) >= 10 then
    raise exception 'Tienes 10 solicitudes abiertas. Responde en una de ellas o espera a que las resolvamos.' using errcode = '22023';
  end if;
  insert into public.support_tickets (client_id, project_id, subject, category, channel, priority, created_by,
                                      contract_id)
  values (v_client, p_project, v_subject, coalesce(p_category, 'consulta'), 'portal',
          case when p_category = 'error' then 'alta' else 'media' end, (select auth.uid()),
          (select id from public.maintenance_contracts where client_id = v_client and status = 'activo' order by start_date desc limit 1))
  returning id into v_id;
  insert into public.support_messages (ticket_id, author_id, from_client, body) values (v_id, (select auth.uid()), true, v_body);
  return v_id;
end $$;
revoke all on function public.portal_create_ticket(text, text, text, uuid) from public, anon;
grant execute on function public.portal_create_ticket(text, text, text, uuid) to authenticated;

create or replace function public.portal_reply_ticket(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_client uuid := public.portal_client();
  v_status text;
  v_body text := btrim(coalesce(p_body, ''));
begin
  select status into v_status from public.support_tickets where id = p_id and client_id = v_client;
  if not found then raise exception 'Solicitud no encontrada' using errcode = 'P0002'; end if;
  if v_status = 'cerrado' then
    raise exception 'Esta solicitud está cerrada. Abre una nueva si necesitas algo más.' using errcode = '22023';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 4000 then
    raise exception 'Escribe tu mensaje (máximo 4 000 caracteres)' using errcode = '22023';
  end if;
  insert into public.support_messages (ticket_id, author_id, from_client, body) values (p_id, (select auth.uid()), true, v_body);
end $$;
revoke all on function public.portal_reply_ticket(uuid, text) from public, anon;
grant execute on function public.portal_reply_ticket(uuid, text) to authenticated;

-- Conversación del ticket SIN notas internas; el equipo aparece por nombre de pila
create or replace function public.portal_ticket(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_client uuid := public.portal_client();
  t public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_id and client_id = v_client;
  if not found then raise exception 'Solicitud no encontrada' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'id', t.id, 'number', t.number, 'subject', t.subject, 'status', t.status, 'category', t.category, 'created_at', t.created_at,
    'project', (select jsonb_build_object('id', p.id, 'name', p.name) from public.projects p where p.id = t.project_id),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
               'from_client', m.from_client, 'body', m.body, 'created_at', m.created_at,
               'author', case when m.from_client then 'Tú'
                              else coalesce(nullif(split_part(btrim(pr.full_name), ' ', 1), ''), 'Equipo Web Studio') end)
             order by m.created_at)
      from public.support_messages m left join public.profiles pr on pr.id = m.author_id
      where m.ticket_id = t.id and not m.internal), '[]'::jsonb)
  );
end $$;
revoke all on function public.portal_ticket(uuid) from public, anon;
grant execute on function public.portal_ticket(uuid) to authenticated;

-- El resumen del portal incluye sus solicitudes de soporte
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
    'balance', coalesce((select sum(s.balance) from public.invoice_summary s where s.client_id = v_client and s.status = 'emitida'), 0),
    'tickets', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'number', t.number, 'subject', t.subject, 'status', t.status, 'category', t.category,
               'created_at', t.created_at, 'updated_at', t.updated_at) order by t.updated_at desc)
      from public.support_tickets t where t.client_id = v_client), '[]'::jsonb)
  );
end $$;
revoke all on function public.portal_overview() from public, anon;
grant execute on function public.portal_overview() to authenticated;


-- ---------------------------------------------------------------------
-- 6. El rol Soporte entra al panel: ya tiene soporte.*, crm.ver, proyectos, tareas y suscripciones.ver
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 7. Dashboard: tickets y mantenimiento por facturar este mes
-- ---------------------------------------------------------------------
create or replace function public.dashboard_summary(p_from date, p_to date)
returns jsonb language plpgsql stable security invoker
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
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
    'income',          coalesce((select sum(amount) from public.transactions where type = 'ingreso' and voided_at is null and date between p_from and p_to), 0),
    'expenses',        coalesce((select sum(amount) from public.transactions where type = 'gasto'   and voided_at is null and date between p_from and p_to), 0),
    'sales',           coalesce((select sum(t.total) from public.quotations q join public.quotation_totals t on t.quotation_id = q.id
                                  where q.accepted_at >= v_from and q.accepted_at < v_to), 0),
    'quotes_sent',     (select count(*) from public.quotations where sent_at >= v_from and sent_at < v_to),
    'quotes_accepted', (select count(*) from public.quotations where accepted_at >= v_from and accepted_at < v_to),
    'quotes_open',     (select count(*) from public.quotations where status in ('enviada', 'vista') and valid_until >= current_date),
    'new_clients',     (select count(*) from public.clients where created_at >= v_from and created_at < v_to),
    'new_leads',       (select count(*) from public.leads where created_at >= v_from and created_at < v_to),
    'leads_pending',   (select count(*) from public.leads where status = 'nuevo'),
    'receivable',      coalesce((select sum(pending) from public.project_balances where status <> 'cancelado'), 0),
    'invoiced',        coalesce((select sum(total) from public.invoice_summary where status = 'emitida' and issue_date between p_from and p_to), 0),
    'invoices_open',   coalesce((select sum(balance) from public.invoice_summary where status = 'emitida'), 0),
    'invoices_overdue', (select count(*) from public.invoice_summary where payment_status = 'vencida'),
    'invoices_overdue_amount', coalesce((select sum(balance) from public.invoice_summary where payment_status = 'vencida'), 0),
    'tickets_open',    (select count(*) from public.support_tickets where status in ('abierto', 'en_progreso', 'esperando_cliente')),
    'tickets_sla_breached', (select count(*) from public.support_tickets where status in ('abierto', 'en_progreso') and sla_due_at < now()),
    'my_tickets_open', (select count(*) from public.support_tickets where status in ('abierto', 'en_progreso', 'esperando_cliente') and assignee_id = (select auth.uid())),
    'maintenance_to_bill', (select count(*) from public.maintenance_contracts m
                             where m.status = 'activo' and m.start_date <= (date_trunc('month', current_date) + interval '1 month - 1 day')::date
                               and (m.end_date is null or m.end_date >= date_trunc('month', current_date)::date)
                               and not exists (select 1 from public.invoices i where i.maintenance_contract_id = m.id
                                               and i.billing_period = date_trunc('month', current_date)::date and i.status <> 'anulada')),
    'tasks_open',      (select count(*) from public.project_tasks where status <> 'completada'),
    'tasks_overdue',   (select count(*) from public.project_tasks where status <> 'completada' and due_date < current_date),
    'my_tasks_open',   (select count(*) from public.project_tasks where status <> 'completada' and assignee_id = (select auth.uid())),
    'my_tasks_overdue', (select count(*) from public.project_tasks where status <> 'completada' and assignee_id = (select auth.uid()) and due_date < current_date),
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
          (select sum(amount) from public.transactions where type = 'ingreso' and voided_at is null and date >= m and date < m + interval '1 month') i,
          (select sum(amount) from public.transactions where type = 'gasto'   and voided_at is null and date >= m and date < m + interval '1 month') e
        from generate_series(least(date_trunc('month', p_from), date_trunc('month', p_to) - interval '5 months'),
                             date_trunc('month', p_to), interval '1 month') as m
      ) s
    ), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.dashboard_summary(date, date) from public, anon;
grant execute on function public.dashboard_summary(date, date) to authenticated;
