-- =====================================================================
-- FASE 1 · Roles, permisos por módulo/acción y bitácora de auditoría
-- ---------------------------------------------------------------------
-- Migración ADITIVA sobre el esquema existente (la base real ya tiene datos):
--   * No borra ni renombra tablas.
--   * `profiles.role` pasa de un CHECK fijo (admin/staff/viewer) a una
--     clave foránea a `roles`. Se conservan 'staff' y 'viewer' (sin permisos).
--   * `is_admin()` sigue existiendo y ahora es verdadero para 'superadmin'
--     y 'admin', así todas las políticas RLS actuales siguen funcionando.
--   * Los usuarios 'admin' actuales pasan a 'superadmin' (solo si aún no
--     hay ninguno): el dueño del negocio conserva el control total.
-- Los demás roles (comercial, finanzas, desarrollador, soporte, cliente)
-- quedan definidos con sus permisos, pero NO ven datos hasta que cada módulo
-- reescriba sus políticas con has_permission() (fases 2 en adelante).
-- Requiere desplegar a la vez el cambio del panel que acepta 'superadmin'
-- (src/features/admin/auth/roles.ts); si no, el superadmin no entra al panel.
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Catálogo de roles y permisos
-- ---------------------------------------------------------------------
create table if not exists public.roles (
  code         text primary key check (code ~ '^[a-z_]{3,30}$'),
  name         text not null check (char_length(name) between 2 and 60),
  description  text check (char_length(description) <= 300),
  is_internal  boolean not null default true,  -- false = usuario externo (cliente)
  sort_order   int not null default 0
);

create table if not exists public.permissions (
  code         text primary key check (code ~ '^[a-z_]+\.[a-z_]+$'),
  module       text not null check (module ~ '^[a-z_]+$'),
  action       text not null check (action in ('ver', 'crear', 'editar', 'eliminar', 'aprobar', 'exportar', 'administrar')),
  description  text check (char_length(description) <= 300),
  constraint permissions_code_matches check (code = module || '.' || action)
);
create index if not exists permissions_module_idx on public.permissions (module);

create table if not exists public.role_permissions (
  role_code        text not null references public.roles (code) on update cascade on delete cascade,
  permission_code  text not null references public.permissions (code) on update cascade on delete cascade,
  primary key (role_code, permission_code)
);
create index if not exists role_permissions_permission_idx on public.role_permissions (permission_code);

insert into public.roles (code, name, description, is_internal, sort_order) values
  ('superadmin',    'Superadministrador', 'Control total, incluida la gestión de administradores y la matriz de permisos.', true, 1),
  ('admin',         'Administrador',      'Gestiona todos los módulos y usuarios no administradores.', true, 2),
  ('comercial',     'Gerente comercial',  'CRM, prospectos, oportunidades y cotizaciones.', true, 3),
  ('finanzas',      'Finanzas',           'Facturación, cobros, gastos, suscripciones y reportes financieros.', true, 4),
  ('desarrollador', 'Desarrollador',      'Proyectos asignados, tareas, entregables y activos técnicos. Sin acceso financiero.', true, 5),
  ('soporte',       'Soporte',            'Tickets, mantenimiento y consultas de clientes.', true, 6),
  ('cliente',       'Cliente',            'Acceso al portal privado: solo sus propios datos.', false, 7),
  ('staff',         'Personal (heredado)', 'Rol del esquema anterior. Sin permisos; reasignar a un rol concreto.', true, 98),
  ('viewer',        'Sin acceso',         'Rol por defecto de los usuarios nuevos. Sin permisos.', true, 99)
on conflict (code) do update set
  name = excluded.name, description = excluded.description,
  is_internal = excluded.is_internal, sort_order = excluded.sort_order;

-- Permisos: módulo × acción básica, más acciones especiales
insert into public.permissions (code, module, action)
select m || '.' || a, m, a
from unnest(array['dashboard', 'crm', 'cotizaciones', 'facturacion', 'finanzas', 'proyectos', 'tareas',
                  'suscripciones', 'soporte', 'activos', 'documentos', 'reportes', 'ia', 'usuarios',
                  'configuracion']) as m,
     unnest(array['ver', 'crear', 'editar', 'eliminar']) as a
on conflict (code) do nothing;

insert into public.permissions (code, module, action, description) values
  ('cotizaciones.aprobar',  'cotizaciones', 'aprobar',     'Autorizar descuentos y cotizaciones pendientes de revisión.'),
  ('facturacion.aprobar',   'facturacion',  'aprobar',     'Emitir y anular documentos de cobro.'),
  ('finanzas.exportar',     'finanzas',     'exportar',    'Exportar reportes financieros.'),
  ('reportes.exportar',     'reportes',     'exportar',    'Exportar reportes.'),
  ('usuarios.administrar',  'usuarios',     'administrar', 'Asignar roles a usuarios no administradores.'),
  ('ia.administrar',        'ia',           'administrar', 'Configurar agentes, proveedores, prompts y herramientas de IA.'),
  ('auditoria.ver',         'auditoria',    'ver',         'Consultar la bitácora de actividad.')
on conflict (code) do update set description = excluded.description;

-- Matriz inicial. 'superadmin' tiene todo implícitamente (ver has_permission).
-- Se recalcula entera en cada ejecución para que este archivo sea la fuente de verdad.
delete from public.role_permissions where role_code in ('admin', 'comercial', 'finanzas', 'desarrollador', 'soporte', 'cliente', 'staff', 'viewer');

insert into public.role_permissions (role_code, permission_code)
select 'admin', code from public.permissions
on conflict do nothing;

insert into public.role_permissions (role_code, permission_code)
select r, p from (values
  -- Gerente comercial
  ('comercial', 'dashboard.ver'),
  ('comercial', 'crm.ver'), ('comercial', 'crm.crear'), ('comercial', 'crm.editar'),
  ('comercial', 'cotizaciones.ver'), ('comercial', 'cotizaciones.crear'), ('comercial', 'cotizaciones.editar'),
  ('comercial', 'proyectos.ver'), ('comercial', 'documentos.ver'), ('comercial', 'reportes.ver'),
  ('comercial', 'suscripciones.ver'), ('comercial', 'ia.ver'),
  -- Finanzas
  ('finanzas', 'dashboard.ver'), ('finanzas', 'crm.ver'), ('finanzas', 'cotizaciones.ver'),
  ('finanzas', 'facturacion.ver'), ('finanzas', 'facturacion.crear'), ('finanzas', 'facturacion.editar'), ('finanzas', 'facturacion.aprobar'),
  ('finanzas', 'finanzas.ver'), ('finanzas', 'finanzas.crear'), ('finanzas', 'finanzas.editar'), ('finanzas', 'finanzas.exportar'),
  ('finanzas', 'suscripciones.ver'), ('finanzas', 'suscripciones.crear'), ('finanzas', 'suscripciones.editar'),
  ('finanzas', 'reportes.ver'), ('finanzas', 'reportes.exportar'), ('finanzas', 'documentos.ver'),
  -- Desarrollador (sin finanzas ni facturación)
  ('desarrollador', 'proyectos.ver'), ('desarrollador', 'proyectos.editar'),
  ('desarrollador', 'tareas.ver'), ('desarrollador', 'tareas.crear'), ('desarrollador', 'tareas.editar'),
  ('desarrollador', 'activos.ver'), ('desarrollador', 'documentos.ver'), ('desarrollador', 'documentos.crear'),
  ('desarrollador', 'soporte.ver'), ('desarrollador', 'soporte.editar'),
  -- Soporte
  ('soporte', 'soporte.ver'), ('soporte', 'soporte.crear'), ('soporte', 'soporte.editar'),
  ('soporte', 'crm.ver'), ('soporte', 'proyectos.ver'), ('soporte', 'suscripciones.ver'),
  ('soporte', 'activos.ver'), ('soporte', 'documentos.ver')
  -- 'cliente' no tiene permisos de panel: el portal (fase 6) filtra por propiedad del registro.
) as v(r, p)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 2. profiles.role → clave foránea a roles
-- ---------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_fkey') then
    alter table public.profiles
      add constraint profiles_role_fkey foreign key (role) references public.roles (code) on update cascade;
  end if;
end $$;
create index if not exists profiles_role_idx on public.profiles (role);

-- ---------------------------------------------------------------------
-- 3. Funciones de autorización (SECURITY DEFINER: evitan recursión en RLS;
--    solo informan sobre el propio usuario que llama)
-- ---------------------------------------------------------------------
create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'superadmin');
$$;

-- Se mantiene la firma: todas las políticas existentes la usan
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('superadmin', 'admin'));
$$;

create or replace function public.has_permission(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = (select auth.uid())
      and (pr.role = 'superadmin'
           or exists (select 1 from public.role_permissions rp
                      where rp.role_code = pr.role and rp.permission_code = p_code))
  );
$$;

-- Permisos del usuario actual (para que la interfaz oculte lo que no puede usar;
-- la autorización real la hacen RLS y las funciones del servidor)
create or replace function public.my_permissions()
returns setof text language sql stable security definer set search_path = '' as $$
  select p.code from public.permissions p
  join public.profiles pr on pr.id = (select auth.uid())
  where pr.role = 'superadmin'
     or exists (select 1 from public.role_permissions rp where rp.role_code = pr.role and rp.permission_code = p.code)
  order by p.code;
$$;

revoke all on function public.is_superadmin()      from public, anon;
revoke all on function public.is_admin()           from public, anon;
revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.my_permissions()     from public, anon;
grant execute on function public.is_superadmin()      to authenticated;
grant execute on function public.is_admin()           to authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.my_permissions()     to authenticated;

-- ---------------------------------------------------------------------
-- 4. Protección de cambios de rol
--    * Nadie cambia su propio rol.
--    * Solo un superadmin asigna o retira los roles superadmin/admin.
--    * El resto de roles requiere 'usuarios.administrar'.
--    * Desde el SQL Editor (sin sesión de usuario) se permite: así se crea
--      el primer superadmin.
-- ---------------------------------------------------------------------
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if new.role is not distinct from old.role or uid is null then
    return new;
  end if;
  if new.id = uid then
    raise exception 'No puedes cambiar tu propio rol' using errcode = '42501';
  end if;
  if (new.role in ('superadmin', 'admin') or old.role in ('superadmin', 'admin')) and not public.is_superadmin() then
    raise exception 'Solo un superadministrador puede asignar o retirar roles de administración' using errcode = '42501';
  end if;
  if not public.has_permission('usuarios.administrar') then
    raise exception 'No tienes permiso para cambiar roles' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.guard_profile_role() from public, anon, authenticated;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role before update of role on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------
-- 5. Bitácora de actividad (inmutable desde la API)
-- ---------------------------------------------------------------------
create table if not exists public.activity_logs (
  id           bigint generated always as identity primary key,
  occurred_at  timestamptz not null default now(),
  actor_id     uuid references auth.users (id) on delete set null,
  action       text not null check (action in ('insert', 'update', 'delete')),
  entity       text not null check (entity ~ '^[a-z_]+$'),
  entity_id    text,
  changes      jsonb
);
create index if not exists activity_logs_entity_idx   on public.activity_logs (entity, entity_id, occurred_at desc);
create index if not exists activity_logs_actor_idx    on public.activity_logs (actor_id);
create index if not exists activity_logs_occurred_idx on public.activity_logs (occurred_at desc);

-- Registra quién cambió qué. En UPDATE guarda solo los campos que cambiaron.
create or replace function public.log_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_changes jsonb;
  v_id text;
begin
  if tg_op = 'INSERT' then
    v_changes := to_jsonb(new);
    v_id := to_jsonb(new) ->> 'id';
  elsif tg_op = 'DELETE' then
    v_changes := to_jsonb(old);
    v_id := to_jsonb(old) ->> 'id';
  else
    select jsonb_object_agg(n.key, jsonb_build_object('antes', o.value, 'despues', n.value))
      into v_changes
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key <> 'updated_at';
    if v_changes is null then return new; end if;  -- solo cambió updated_at
    v_id := to_jsonb(new) ->> 'id';
  end if;

  insert into public.activity_logs (actor_id, action, entity, entity_id, changes)
  values ((select auth.uid()), lower(tg_op), tg_table_name, v_id, v_changes);
  return coalesce(new, old);
end $$;
revoke all on function public.log_activity() from public, anon, authenticated;

-- Tablas con operaciones sensibles (dinero, precios, contratos, roles, configuración).
-- quotation_items no se audita fila a fila: save_quotation las reemplaza en bloque
-- y el cambio queda reflejado en la cabecera de la cotización.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'clients', 'quotations', 'transactions', 'maintenance_contracts',
                           'services', 'settings', 'role_permissions']
  loop
    execute format('drop trigger if exists log_activity on public.%I', t);
    execute format('create trigger log_activity after insert or update or delete on public.%I
                    for each row execute function public.log_activity()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 6. RLS de las tablas nuevas
-- ---------------------------------------------------------------------
alter table public.roles            enable row level security;
alter table public.permissions      enable row level security;
alter table public.role_permissions enable row level security;
alter table public.activity_logs    enable row level security;

-- Cualquier usuario con sesión puede leer el catálogo (nombres de roles en la interfaz)
drop policy if exists roles_read on public.roles;
create policy roles_read on public.roles for select to authenticated using (true);
drop policy if exists permissions_read on public.permissions;
create policy permissions_read on public.permissions for select to authenticated using (true);
drop policy if exists role_permissions_read on public.role_permissions;
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

-- Solo el superadmin modifica la matriz de permisos
drop policy if exists role_permissions_write on public.role_permissions;
create policy role_permissions_write on public.role_permissions for all to authenticated
  using ((select public.is_superadmin())) with check ((select public.is_superadmin()));

-- Bitácora: solo lectura con permiso; nadie inserta, edita ni borra desde la API
drop policy if exists activity_logs_read on public.activity_logs;
create policy activity_logs_read on public.activity_logs for select to authenticated
  using ((select public.has_permission('auditoria.ver')));

revoke all on public.roles, public.permissions, public.role_permissions, public.activity_logs from anon;
revoke insert, update, delete, truncate on public.roles, public.permissions, public.activity_logs from authenticated;

-- ---------------------------------------------------------------------
-- 7. El administrador actual pasa a superadmin (solo la primera vez)
-- ---------------------------------------------------------------------
update public.profiles set role = 'superadmin'
where role = 'admin'
  and not exists (select 1 from public.profiles where role = 'superadmin');
