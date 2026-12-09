-- =====================================================================
-- Ajustes recomendados por el analizador de seguridad y rendimiento de
-- Supabase sobre el proyecto real. Idempotente.
-- =====================================================================

-- 1. search_path fijo en las funciones de trigger
alter function public.set_updated_at() set search_path = public;
alter function public.log_project_status() set search_path = public;

-- 2. Funciones internas que no deben poder llamarse desde la API pública
--    (handle_new_user solo la usa el trigger; is_admin solo las políticas RLS
--    de usuarios con sesión iniciada).
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 3. Políticas: evaluar auth.uid() / is_admin() una vez por consulta, no por fila
drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

do $$
declare t text;
begin
  foreach t in array array['services','service_features','templates','clients','projects','project_tasks',
                           'project_activities','quotations','quotation_items','transactions',
                           'maintenance_contracts','settings']
  loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- 4. Leads: una sola política por acción (antes había dos políticas de INSERT
--    para usuarios con sesión). El público y los usuarios solo insertan;
--    el administrador además lee, actualiza y borra.
drop policy if exists leads_admin_all on public.leads;
drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads for insert to anon, authenticated
  with check (status = 'nuevo' and client_id is null);
drop policy if exists leads_admin_select on public.leads;
create policy leads_admin_select on public.leads for select to authenticated using ((select public.is_admin()));
drop policy if exists leads_admin_update on public.leads;
create policy leads_admin_update on public.leads for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists leads_admin_delete on public.leads;
create policy leads_admin_delete on public.leads for delete to authenticated using ((select public.is_admin()));

-- 5. Índice para la clave foránea created_by de la bitácora
create index if not exists project_activities_created_by_idx on public.project_activities (created_by);
