-- =====================================================================
-- Fase 5 · Proyectos y tareas (ERP)
--
-- Principios:
--   * El dinero del proyecto sale de la tabla `projects`: el monto acordado vive
--     en `project_financials`, que solo leen quienes manejan dinero (administración,
--     comercial, finanzas). Un desarrollador ve el proyecto, nunca su monto, ni
--     siquiera pidiéndolo directamente a la API.
--   * Equipo por proyecto (`project_members`). Quien tiene proyectos.administrar
--     (administración, comercial, soporte) ve todos; el desarrollador solo aquellos
--     en los que está asignado. Asignarle una tarea lo añade al equipo.
--   * Tareas con estado, prioridad, responsable, vencimiento y horas estimadas.
--     Completar una tarea queda en la bitácora del proyecto.
-- Idempotente: se puede ejecutar varias veces.
-- Requiere aplicar y mergear el PR seguidos: elimina projects.agreed_amount.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Permisos nuevos y matriz
-- ---------------------------------------------------------------------
insert into public.permissions (code, module, action, description) values
  ('proyectos.administrar', 'proyectos', 'administrar', 'Ver todos los proyectos (no solo los asignados) y, con proyectos.editar, gestionar su equipo.')
on conflict (code) do nothing;

insert into public.role_permissions (role_code, permission_code) values
  ('admin', 'proyectos.administrar'),
  ('comercial', 'proyectos.administrar'), ('comercial', 'tareas.ver'),
  ('soporte', 'proyectos.administrar'), ('soporte', 'tareas.ver'), ('soporte', 'dashboard.ver'),
  ('desarrollador', 'dashboard.ver')
on conflict do nothing;

-- ¿Puede ver importes de proyectos? (montos acordados, saldos)
create or replace function public.can_see_money()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or public.has_permission('finanzas.ver')
      or public.has_permission('facturacion.ver') or public.has_permission('cotizaciones.ver')
$$;
revoke all on function public.can_see_money() from public, anon;
grant execute on function public.can_see_money() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Equipo del proyecto
-- ---------------------------------------------------------------------
create table if not exists public.project_members (
  project_id  uuid not null references public.projects (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  is_lead     boolean not null default false,
  added_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_members_user_idx on public.project_members (user_id);
create index if not exists project_members_added_by_idx on public.project_members (added_by);
create unique index if not exists project_members_one_lead on public.project_members (project_id) where is_lead;

-- ¿El usuario actual puede ver este proyecto?
create or replace function public.project_access(p_project uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or public.has_permission('proyectos.administrar')
      or exists (select 1 from public.project_members m where m.project_id = p_project and m.user_id = (select auth.uid()))
$$;
revoke all on function public.project_access(uuid) from public, anon;
grant execute on function public.project_access(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Monto acordado fuera de `projects`
-- ---------------------------------------------------------------------
create table if not exists public.project_financials (
  project_id     uuid primary key references public.projects (id) on delete cascade,
  agreed_amount  numeric(12,2) not null default 0 check (agreed_amount >= 0),
  updated_at     timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'projects' and column_name = 'agreed_amount') then
    insert into public.project_financials (project_id, agreed_amount)
    select id, agreed_amount from public.projects
    on conflict (project_id) do update set agreed_amount = excluded.agreed_amount;
  end if;
end $$;

-- Saldos de proyecto: mismas columnas y orden que antes, el monto viene de project_financials
create or replace view public.project_balances with (security_invoker = true) as
select
  p.id as project_id,
  p.name,
  p.client_id,
  p.status,
  coalesce(f.agreed_amount, 0)::numeric(12,2)                      as agreed_amount,
  coalesce(tx.paid, 0)                                             as paid,
  coalesce(tx.expenses, 0)                                         as expenses,
  greatest(coalesce(f.agreed_amount, 0) - coalesce(tx.paid, 0), 0) as pending,
  coalesce(tx.paid, 0) - coalesce(tx.expenses, 0)                  as profit,
  coalesce(inv.invoiced, 0)                                        as invoiced
from public.projects p
left join public.project_financials f on f.project_id = p.id
left join lateral (
  select sum(t.amount) filter (where t.type = 'ingreso') as paid,
         sum(t.amount) filter (where t.type = 'gasto')   as expenses
  from public.transactions t
  where t.project_id = p.id and t.voided_at is null
) tx on true
left join lateral (
  select sum(s.total) as invoiced from public.invoice_summary s
  where s.project_id = p.id and s.status = 'emitida'
) inv on true;

alter table public.projects drop column if exists agreed_amount;

-- ---------------------------------------------------------------------
-- 4. Tareas
-- ---------------------------------------------------------------------
alter table public.project_tasks add column if not exists description text;
alter table public.project_tasks add column if not exists status text not null default 'pendiente';
alter table public.project_tasks add column if not exists priority text not null default 'media';
alter table public.project_tasks add column if not exists assignee_id uuid references public.profiles (id) on delete set null;
alter table public.project_tasks add column if not exists estimated_hours numeric(6,2);
alter table public.project_tasks add column if not exists completed_at timestamptz;
alter table public.project_tasks add column if not exists created_by uuid references public.profiles (id) on delete set null default auth.uid();
update public.project_tasks set status = 'completada', completed_at = coalesce(completed_at, updated_at) where done and status <> 'completada';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'project_tasks_fields_chk') then
    alter table public.project_tasks add constraint project_tasks_fields_chk check (
      status in ('pendiente', 'en_progreso', 'en_revision', 'bloqueada', 'completada')
      and priority in ('baja', 'media', 'alta', 'urgente')
      and (description is null or char_length(description) <= 4000)
      and (estimated_hours is null or estimated_hours between 0 and 999));
  end if;
end $$;
create index if not exists project_tasks_assignee_idx on public.project_tasks (assignee_id, status);
create index if not exists project_tasks_status_due_idx on public.project_tasks (status, due_date);
create index if not exists project_tasks_created_by_idx on public.project_tasks (created_by);

-- `done` se mantiene sincronizado con el estado (compatibilidad)
create or replace function public.sync_task_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.done is distinct from old.done and new.status is not distinct from old.status then
    new.status := case when new.done then 'completada' else 'pendiente' end;
  elsif tg_op = 'INSERT' and new.done and new.status = 'pendiente' then
    new.status := 'completada';
  end if;
  new.done := new.status = 'completada';
  if new.status = 'completada' then
    new.completed_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'completada' then old.completed_at end, now());
  else
    new.completed_at := null;
  end if;
  return new;
end $$;
drop trigger if exists sync_task_status on public.project_tasks;
create trigger sync_task_status before insert or update on public.project_tasks
  for each row execute function public.sync_task_status();

-- Tras guardar: quien recibe una tarea entra al equipo; completar queda en la bitácora
create or replace function public.after_task_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id) then
    insert into public.project_members (project_id, user_id) values (new.project_id, new.assignee_id)
    on conflict do nothing;
  end if;
  if new.status = 'completada' and (tg_op = 'INSERT' or old.status is distinct from 'completada') then
    insert into public.project_activities (project_id, kind, description)
    values (new.project_id, 'tarea', left('Tarea completada: ' || new.title, 2000));
  end if;
  return new;
end $$;
revoke all on function public.after_task_change() from public, anon, authenticated;
drop trigger if exists after_task_change on public.project_tasks;
create trigger after_task_change after insert or update on public.project_tasks
  for each row execute function public.after_task_change();

-- El responsable de una tarea debe ser alguien del equipo interno
create or replace function public.check_task_assignee()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (select 1 from public.profiles p join public.roles r on r.code = p.role
                     where p.id = new.assignee_id and r.is_internal and p.role not in ('viewer', 'staff')) then
    raise exception 'La tarea solo se asigna a alguien del equipo' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.check_task_assignee() from public, anon, authenticated;
drop trigger if exists check_task_assignee on public.project_tasks;
create trigger check_task_assignee before insert or update of assignee_id on public.project_tasks
  for each row execute function public.check_task_assignee();

-- ---------------------------------------------------------------------
-- 5. Bitácora del proyecto
-- ---------------------------------------------------------------------
alter table public.project_activities drop constraint if exists project_activities_kind_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'project_activities_kind_chk') then
    alter table public.project_activities add constraint project_activities_kind_chk
      check (kind in ('nota', 'estado', 'pago', 'entrega', 'reunion', 'tarea', 'equipo'));
  end if;
end $$;
create index if not exists project_activities_created_by_idx on public.project_activities (created_by);

-- El cambio de estado lo escribe el sistema (aunque quien cambia no pueda escribir en la bitácora)
create or replace function public.log_project_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.project_activities (project_id, kind, description)
    values (new.id, 'estado', format('Estado: %s → %s', old.status, new.status));
  end if;
  return new;
end $$;
revoke all on function public.log_project_status() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Operaciones
-- ---------------------------------------------------------------------

-- Crear un proyecto con su monto (si quien crea puede ver dinero) y su responsable
create or replace function public.create_project(p jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_lead uuid := nullif(p ->> 'lead_id', '')::uuid;
begin
  if not public.has_permission('proyectos.crear') then
    raise exception 'No tienes permiso para crear proyectos' using errcode = '42501';
  end if;
  insert into public.projects (name, client_id, service_id, template_id, status, start_date, due_date, site_url, repo_url, notes)
  values (btrim(p ->> 'name'), (p ->> 'client_id')::uuid, nullif(p ->> 'service_id', '')::uuid, nullif(p ->> 'template_id', '')::uuid,
          coalesce(nullif(p ->> 'status', ''), 'prospecto'), nullif(p ->> 'start_date', '')::date, nullif(p ->> 'due_date', '')::date,
          nullif(btrim(p ->> 'site_url'), ''), nullif(btrim(p ->> 'repo_url'), ''), nullif(btrim(p ->> 'notes'), ''))
  returning id into v_id;
  if public.can_see_money() then
    insert into public.project_financials (project_id, agreed_amount)
    values (v_id, coalesce(nullif(p ->> 'agreed_amount', '')::numeric, 0));
  end if;
  if v_lead is not null then
    perform public.set_project_member(v_id, v_lead, true);
  end if;
  return v_id;
end $$;

-- Añadir o quitar a alguien del equipo; is_lead marca al responsable (uno por proyecto)
create or replace function public.set_project_member(p_project uuid, p_user uuid, p_lead boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.has_permission('proyectos.editar') and public.has_permission('proyectos.administrar')) then
    raise exception 'No tienes permiso para gestionar el equipo del proyecto' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles pr join public.roles r on r.code = pr.role
                 where pr.id = p_user and r.is_internal and pr.role not in ('viewer', 'staff')) then
    raise exception 'Solo se añade al equipo a personas con un rol interno' using errcode = '22023';
  end if;
  if p_lead then
    update public.project_members set is_lead = false where project_id = p_project and is_lead and user_id <> p_user;
  end if;
  insert into public.project_members (project_id, user_id, is_lead) values (p_project, p_user, p_lead)
  on conflict (project_id, user_id) do update set is_lead = excluded.is_lead;
  insert into public.project_activities (project_id, kind, description)
  values (p_project, 'equipo', format('%s se une al equipo%s',
          (select coalesce(nullif(btrim(full_name), ''), 'Un miembro') from public.profiles where id = p_user),
          case when p_lead then ' como responsable' else '' end));
end $$;
revoke all on function public.set_project_member(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_project_member(uuid, uuid, boolean) to authenticated;
revoke all on function public.create_project(jsonb) from public, anon;
grant execute on function public.create_project(jsonb) to authenticated;

create or replace function public.remove_project_member(p_project uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.has_permission('proyectos.editar') and public.has_permission('proyectos.administrar')) then
    raise exception 'No tienes permiso para gestionar el equipo del proyecto' using errcode = '42501';
  end if;
  if exists (select 1 from public.project_tasks where project_id = p_project and assignee_id = p_user and status <> 'completada') then
    raise exception 'Tiene tareas abiertas en este proyecto: reasígnalas antes de quitarlo del equipo' using errcode = '22023';
  end if;
  delete from public.project_members where project_id = p_project and user_id = p_user;
end $$;
revoke all on function public.remove_project_member(uuid, uuid) from public, anon;
grant execute on function public.remove_project_member(uuid, uuid) to authenticated;

-- Convertir cotización en proyecto: el monto va a project_financials
create or replace function public.convert_quotation_to_project(p_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  q public.quotations;
  v_total numeric;
  v_project uuid;
begin
  if not (public.has_permission('cotizaciones.editar') and public.has_permission('proyectos.crear')) then
    raise exception 'No tienes permiso para convertir cotizaciones en proyectos' using errcode = '42501';
  end if;
  select * into q from public.quotations where id = p_id for update;
  if not found then raise exception 'Cotización no encontrada' using errcode = 'P0002'; end if;
  if q.status = 'convertida' and q.project_id is not null then
    return q.project_id;
  end if;
  if q.status <> 'aceptada' then
    raise exception 'Solo una cotización aceptada se convierte en proyecto' using errcode = '22023';
  end if;
  select total into v_total from public.quotation_totals where quotation_id = p_id;

  if q.project_id is not null then
    update public.projects
       set status = case when status in ('prospecto', 'cotizacion') then 'pendiente_anticipo' else status end
     where id = q.project_id
    returning id into v_project;
  end if;
  if v_project is null then
    insert into public.projects (client_id, name, status, notes)
    values (q.client_id, q.title, 'pendiente_anticipo', format('Creado desde la cotización COT-%s', lpad(q.number::text, 4, '0')))
    returning id into v_project;
  end if;
  insert into public.project_financials (project_id, agreed_amount) values (v_project, v_total)
  on conflict (project_id) do update set agreed_amount = excluded.agreed_amount, updated_at = now();

  update public.quotations set status = 'convertida', project_id = v_project, converted_at = now() where id = p_id;
  if q.opportunity_id is not null then
    update public.opportunities set stage = 'ganada' where id = q.opportunity_id and stage not in ('ganada', 'perdida');
  end if;
  return v_project;
end $$;
revoke all on function public.convert_quotation_to_project(uuid) from public, anon;
grant execute on function public.convert_quotation_to_project(uuid) to authenticated;

-- Avance de cada proyecto visible para el usuario (tareas hechas / total)
create or replace view public.project_progress with (security_invoker = true) as
select p.id as project_id,
       count(t.id)::int                                            as tasks_total,
       count(t.id) filter (where t.status = 'completada')::int    as tasks_done,
       count(t.id) filter (where t.status <> 'completada' and t.due_date < (now() at time zone 'America/Santo_Domingo')::date)::int as tasks_overdue,
       case when count(t.id) = 0 then null
            else round(100.0 * count(t.id) filter (where t.status = 'completada') / count(t.id))::int end as percent
from public.projects p
left join public.project_tasks t on t.project_id = p.id
group by p.id;

-- ---------------------------------------------------------------------
-- 7. Permisos (RLS)
-- ---------------------------------------------------------------------
alter table public.project_members enable row level security;
alter table public.project_financials enable row level security;

do $$
declare t text;
begin
  foreach t in array array['projects', 'project_tasks', 'project_activities', 'project_members', 'project_financials'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists projects_finance_select on public.%I', t);
    execute format('drop policy if exists prj_select on public.%I', t);
    execute format('drop policy if exists prj_insert on public.%I', t);
    execute format('drop policy if exists prj_update on public.%I', t);
    execute format('drop policy if exists prj_delete on public.%I', t);
  end loop;
end $$;

create policy prj_select on public.projects for select to authenticated using (
  ((select public.has_permission('proyectos.ver')) and public.project_access(id))
  or (select public.has_permission('finanzas.ver')) or (select public.has_permission('facturacion.ver')));
create policy prj_insert on public.projects for insert to authenticated with check ((select public.has_permission('proyectos.crear')));
create policy prj_update on public.projects for update to authenticated
  using ((select public.has_permission('proyectos.editar')) and public.project_access(id))
  with check ((select public.has_permission('proyectos.editar')) and public.project_access(id));
create policy prj_delete on public.projects for delete to authenticated using ((select public.has_permission('proyectos.eliminar')));

create policy prj_select on public.project_financials for select to authenticated using ((select public.can_see_money()));
create policy prj_insert on public.project_financials for insert to authenticated
  with check ((select public.can_see_money()) and ((select public.has_permission('proyectos.crear')) or (select public.has_permission('proyectos.editar'))));
create policy prj_update on public.project_financials for update to authenticated
  using ((select public.can_see_money()) and (select public.has_permission('proyectos.editar')))
  with check ((select public.can_see_money()) and (select public.has_permission('proyectos.editar')));
revoke delete, truncate on public.project_financials from anon, authenticated;

create policy prj_select on public.project_members for select to authenticated
  using ((select public.has_permission('proyectos.ver')) and public.project_access(project_id));
-- Altas y bajas solo con set_project_member / remove_project_member (o al asignar una tarea)
revoke insert, update, delete, truncate on public.project_members from anon, authenticated;

create policy prj_select on public.project_tasks for select to authenticated
  using ((select public.has_permission('tareas.ver')) and public.project_access(project_id));
create policy prj_insert on public.project_tasks for insert to authenticated
  with check ((select public.has_permission('tareas.crear')) and public.project_access(project_id));
create policy prj_update on public.project_tasks for update to authenticated
  using ((select public.has_permission('tareas.editar')) and public.project_access(project_id))
  with check ((select public.has_permission('tareas.editar')) and public.project_access(project_id));
create policy prj_delete on public.project_tasks for delete to authenticated
  using ((select public.has_permission('tareas.eliminar')) and public.project_access(project_id));

create policy prj_select on public.project_activities for select to authenticated
  using ((select public.has_permission('proyectos.ver')) and public.project_access(project_id));
create policy prj_insert on public.project_activities for insert to authenticated
  with check (((select public.has_permission('proyectos.editar')) or (select public.has_permission('tareas.editar')))
              and public.project_access(project_id) and kind in ('nota', 'reunion', 'entrega', 'pago'));
revoke update, delete, truncate on public.project_activities from anon, authenticated;
revoke all on public.project_members, public.project_financials from anon;

-- ---------------------------------------------------------------------
-- 8. updated_at y bitácora
-- ---------------------------------------------------------------------
drop trigger if exists set_updated_at on public.project_financials;
create trigger set_updated_at before update on public.project_financials for each row execute function public.set_updated_at();
do $$
declare t text;
begin
  foreach t in array array['projects', 'project_financials'] loop
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;
-- project_members no tiene columna id: su historial queda en la bitácora del proyecto ('equipo')

-- ---------------------------------------------------------------------
-- 9. Dashboard: tareas abiertas, vencidas y las mías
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
