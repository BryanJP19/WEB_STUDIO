-- =====================================================================
-- FASE 1 · Gestión de usuarios, fechas de cotización y resumen del dashboard
-- ---------------------------------------------------------------------
-- Aditiva e idempotente. Requiere 20261216000000_roles_permisos_auditoria.sql.
--   1. role_permissions: una política por acción (aviso de rendimiento del
--      analizador: dos políticas permisivas para SELECT).
--   2. admin_list_users(): usuarios con su correo (auth.users no es accesible
--      desde la API). Exige 'usuarios.ver'.
--   3. quotations.sent_at / accepted_at: cuándo se envió y se aceptó cada
--      cotización, para medir conversión por período. Las fija un trigger.
--   4. dashboard_summary(desde, hasta): indicadores del período calculados en
--      la base. SECURITY INVOKER: respeta RLS del usuario (no revela nada que
--      el usuario no pueda leer ya).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Políticas de role_permissions: lectura para todos con sesión,
--    escritura solo superadmin, una política por acción
-- ---------------------------------------------------------------------
drop policy if exists role_permissions_write on public.role_permissions;
drop policy if exists role_permissions_insert on public.role_permissions;
drop policy if exists role_permissions_update on public.role_permissions;
drop policy if exists role_permissions_delete on public.role_permissions;
create policy role_permissions_insert on public.role_permissions for insert to authenticated
  with check ((select public.is_superadmin()));
create policy role_permissions_update on public.role_permissions for update to authenticated
  using ((select public.is_superadmin())) with check ((select public.is_superadmin()));
create policy role_permissions_delete on public.role_permissions for delete to authenticated
  using ((select public.is_superadmin()));

-- ---------------------------------------------------------------------
-- 2. Usuarios del sistema
-- ---------------------------------------------------------------------
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, role text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_permission('usuarios.ver') then
    raise exception 'No tienes permiso para ver usuarios' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.role, p.created_at, u.last_sign_in_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by p.created_at;
end $$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- ---------------------------------------------------------------------
-- 3. Fechas de envío y aceptación de cotizaciones
-- ---------------------------------------------------------------------
alter table public.quotations add column if not exists sent_at timestamptz;
alter table public.quotations add column if not exists accepted_at timestamptz;

create or replace function public.set_quotation_status_dates()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status in ('enviada', 'aceptada', 'rechazada', 'vencida') and new.sent_at is null then
      new.sent_at := now();
    end if;
    if new.status = 'aceptada' and new.accepted_at is null then
      new.accepted_at := now();
    elsif new.status <> 'aceptada' then
      new.accepted_at := null;  -- si se revierte la aceptación, deja de contar como venta
    end if;
  end if;
  return new;
end $$;
revoke all on function public.set_quotation_status_dates() from public, anon, authenticated;

drop trigger if exists set_status_dates on public.quotations;
create trigger set_status_dates before insert or update of status on public.quotations
  for each row execute function public.set_quotation_status_dates();

-- Datos existentes: la mejor aproximación disponible
update public.quotations set sent_at = issue_date::timestamptz
  where sent_at is null and status in ('enviada', 'aceptada', 'rechazada', 'vencida');
update public.quotations set accepted_at = updated_at
  where accepted_at is null and status = 'aceptada';

create index if not exists quotations_sent_at_idx on public.quotations (sent_at) where sent_at is not null;
create index if not exists quotations_accepted_at_idx on public.quotations (accepted_at) where accepted_at is not null;
create index if not exists clients_created_at_idx on public.clients (created_at);

-- ---------------------------------------------------------------------
-- 4. Resumen del dashboard
--    Fechas inclusivas. Los importes de lo pendiente y el MRR son a hoy,
--    no del período (son saldos, no flujos). 'monthly' cubre el período y,
--    como mínimo, los 6 meses anteriores a p_to (tendencia del gráfico).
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
