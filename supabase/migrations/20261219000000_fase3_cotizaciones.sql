-- =====================================================================
-- FASE 3 · Catálogo y cotizaciones
-- ---------------------------------------------------------------------
-- Aditiva e idempotente. Requiere las migraciones de las fases 1 y 2.
--   1. settings: ITBIS, anticipo y descuento máximo sin autorización
--   2. services = catálogo único (servicio, producto, paquete, adicional,
--      mantenimiento) con unidad, costo interno y si lleva ITBIS;
--      price_changes guarda cada cambio de precio o costo
--   3. quotations: 8 estados, ITBIS, anticipo, plazo, enlace público
--      (token), respuesta del cliente, autorización de descuento,
--      oportunidad y conversión
--      quotation_items: servicio de origen, costo, ITBIS y unidad
--   4. quotation_totals: subtotal, descuento, base gravada, ITBIS, total,
--      costo, margen y anticipo (misma fórmula que src/features/admin/lib/quoteMath.ts)
--   5. save_quotation(): permisos por rol, bloqueo de aceptadas y regla de
--      descuentos autorizados; approve_quotation_discount()
--   6. Enlace público: get_public_quotation() y respond_public_quotation()
--      (el cliente ve y acepta sin cuenta, solo con el token)
--   7. duplicate_quotation(), convert_quotation_to_project(),
--      create_quotation_from_lead() (partidas exactas del cotizador web)
--   8. RLS por permiso: cotizaciones.* ; catálogo y configuración legibles
--      para quien cotiza
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Configuración
-- ---------------------------------------------------------------------
alter table public.settings add column if not exists itbis_rate numeric(5,2) not null default 18;
alter table public.settings add column if not exists deposit_percent numeric(5,2) not null default 50;
alter table public.settings add column if not exists max_discount_percent numeric(5,2) not null default 10;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'settings_rates_chk') then
    alter table public.settings add constraint settings_rates_chk check (
      itbis_rate between 0 and 100 and deposit_percent between 0 and 100 and max_discount_percent between 0 and 100);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Catálogo
-- ---------------------------------------------------------------------
alter table public.services add column if not exists kind text not null default 'servicio';
alter table public.services add column if not exists unit text not null default 'proyecto';
alter table public.services add column if not exists internal_cost numeric(12,2) not null default 0;
alter table public.services add column if not exists taxable boolean not null default true;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'services_kind_chk') then
    alter table public.services add constraint services_kind_chk check (kind in ('servicio', 'producto', 'paquete', 'adicional', 'mantenimiento'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'services_unit_chk') then
    alter table public.services add constraint services_unit_chk check (unit in ('proyecto', 'mes', 'pagina', 'hora', 'unidad'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'services_cost_chk') then
    alter table public.services add constraint services_cost_chk check (internal_cost >= 0);
  end if;
end $$;
update public.services set kind = 'mantenimiento', unit = 'mes' where slug = 'mantenimiento-web' and kind = 'servicio';

create table if not exists public.price_changes (
  id          bigint generated always as identity primary key,
  service_id  uuid not null references public.services (id) on delete cascade,
  old_price   numeric(12,2),
  new_price   numeric(12,2),
  old_cost    numeric(12,2),
  new_cost    numeric(12,2),
  changed_by  uuid references auth.users (id) on delete set null,
  changed_at  timestamptz not null default now()
);
create index if not exists price_changes_service_idx on public.price_changes (service_id, changed_at desc);
create index if not exists price_changes_changed_by_idx on public.price_changes (changed_by);

create or replace function public.log_price_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.base_price is distinct from old.base_price or new.internal_cost is distinct from old.internal_cost then
    insert into public.price_changes (service_id, old_price, new_price, old_cost, new_cost, changed_by)
    values (new.id, old.base_price, new.base_price, old.internal_cost, new.internal_cost, (select auth.uid()));
  end if;
  return new;
end $$;
revoke all on function public.log_price_change() from public, anon, authenticated;
drop trigger if exists log_price_change on public.services;
create trigger log_price_change after update of base_price, internal_cost on public.services
  for each row execute function public.log_price_change();

-- ---------------------------------------------------------------------
-- 3. Cotizaciones
-- ---------------------------------------------------------------------
alter table public.quotations drop constraint if exists quotations_status_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotations_status_chk') then
    alter table public.quotations add constraint quotations_status_chk check (status in
      ('borrador', 'pendiente_revision', 'enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'convertida'));
  end if;
end $$;

-- Las cotizaciones existentes se crearon sin ITBIS: conservan 0 % para no cambiar su total.
-- Las nuevas toman el ITBIS de Configuración (el panel lo envía al crearlas; 18 % por defecto).
alter table public.quotations add column if not exists tax_rate numeric(5,2) not null default 0;
alter table public.quotations alter column tax_rate set default 18;
alter table public.quotations add column if not exists deposit_percent numeric(5,2) not null default 50;
alter table public.quotations add column if not exists estimated_days int;
alter table public.quotations add column if not exists public_token uuid not null default gen_random_uuid();
alter table public.quotations add column if not exists viewed_at timestamptz;
alter table public.quotations add column if not exists responded_at timestamptz;
alter table public.quotations add column if not exists response_name text;
alter table public.quotations add column if not exists response_note text;
alter table public.quotations add column if not exists discount_approved_by uuid references public.profiles (id) on delete set null;
alter table public.quotations add column if not exists discount_approved_at timestamptz;
alter table public.quotations add column if not exists opportunity_id uuid references public.opportunities (id) on delete set null;
alter table public.quotations add column if not exists converted_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotations_rates_chk') then
    alter table public.quotations add constraint quotations_rates_chk check (tax_rate between 0 and 100 and deposit_percent between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'quotations_days_chk') then
    alter table public.quotations add constraint quotations_days_chk check (estimated_days is null or estimated_days between 1 and 365);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'quotations_response_chk') then
    alter table public.quotations add constraint quotations_response_chk check (
      (response_name is null or char_length(response_name) <= 120) and (response_note is null or char_length(response_note) <= 1000));
  end if;
end $$;
create unique index if not exists quotations_public_token_uniq on public.quotations (public_token);
create index if not exists quotations_opportunity_idx on public.quotations (opportunity_id);
create index if not exists quotations_approved_by_idx on public.quotations (discount_approved_by);

alter table public.quotation_items add column if not exists service_id uuid references public.services (id) on delete set null;
alter table public.quotation_items add column if not exists unit_cost numeric(12,2) not null default 0;
alter table public.quotation_items add column if not exists taxable boolean not null default true;
alter table public.quotation_items add column if not exists unit text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotation_items_cost_chk') then
    alter table public.quotation_items add constraint quotation_items_cost_chk check (unit_cost >= 0 and (unit is null or char_length(unit) <= 20));
  end if;
end $$;
create index if not exists quotation_items_service_idx on public.quotation_items (service_id);

-- Fechas de envío y aceptación: «vista» y «convertida» también cuentan como enviada;
-- «convertida» sigue contando como aceptada
create or replace function public.set_quotation_status_dates()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status in ('enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'convertida') and new.sent_at is null then
      new.sent_at := now();
    end if;
    if new.status in ('aceptada', 'convertida') and new.accepted_at is null then
      new.accepted_at := now();
    elsif new.status not in ('aceptada', 'convertida') then
      new.accepted_at := null;
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 4. Totales
--    descuento efectivo = mín(descuento, subtotal)
--    base gravada = subtotal gravado × (1 − descuento ÷ subtotal)   (el descuento se reparte)
--    ITBIS = base gravada × tasa;  total = subtotal − descuento + ITBIS
--    margen = subtotal − descuento − costo;  anticipo = total × % anticipo
--    Columnas nuevas al final: la vista conserva las 4 originales.
-- ---------------------------------------------------------------------
create or replace view public.quotation_totals with (security_invoker = true) as
with s as (
  select q.id, q.discount, q.tax_rate, q.deposit_percent,
         coalesce(sum(i.quantity * i.unit_price), 0)                             as sub,
         coalesce(sum(i.quantity * i.unit_price) filter (where i.taxable), 0)    as taxable_sub,
         coalesce(sum(i.quantity * i.unit_cost), 0)                              as cost
  from public.quotations q
  left join public.quotation_items i on i.quotation_id = q.id
  group by q.id
), d as (
  select s.*, least(s.discount, s.sub) as eff_discount,
         case when s.sub > 0 then round(s.taxable_sub * (1 - least(s.discount, s.sub) / s.sub), 2) else 0 end as taxable_base
  from s
), t as (
  select d.*, round(d.taxable_base * d.tax_rate / 100, 2) as tax from d
)
select
  t.id                                                         as quotation_id,
  round(t.sub, 2)::numeric(12,2)                               as subtotal,
  t.discount,
  round(t.sub - t.eff_discount + t.tax, 2)::numeric(12,2)      as total,
  t.taxable_base::numeric(12,2)                                as taxable_base,
  t.tax::numeric(12,2)                                         as tax,
  round(t.cost, 2)::numeric(12,2)                              as cost,
  round(t.sub - t.eff_discount - t.cost, 2)::numeric(12,2)     as margin,
  round((t.sub - t.eff_discount + t.tax) * t.deposit_percent / 100, 2)::numeric(12,2) as deposit,
  t.tax_rate,
  t.deposit_percent
from t;

-- ---------------------------------------------------------------------
-- 5. Guardar cotización (cabecera + partidas en una transacción)
-- ---------------------------------------------------------------------
create or replace function public.save_quotation(p_id uuid, p_quote jsonb, p_items jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  old public.quotations;
  v_status   text    := p_quote ->> 'status';
  v_discount numeric := coalesce((p_quote ->> 'discount')::numeric, 0);
  v_sub      numeric;
  v_max      numeric;
  v_approved boolean;
begin
  if not public.has_permission('cotizaciones.editar') then
    raise exception 'No tienes permiso para editar cotizaciones' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Las partidas deben enviarse como lista' using errcode = '22023';
  end if;

  select * into old from public.quotations where id = p_id for update;
  if not found then
    raise exception 'Cotización no encontrada' using errcode = 'P0002';
  end if;
  if old.status in ('aceptada', 'convertida') then
    raise exception 'Una cotización aceptada no se modifica. Duplícala para preparar otra versión.' using errcode = '22023';
  end if;
  -- «vista» la pone el enlace público y «convertida» la conversión a proyecto
  if v_status in ('vista', 'convertida') and v_status is distinct from old.status then
    raise exception 'Ese estado lo asigna el sistema' using errcode = '22023';
  end if;
  if v_discount < 0 then
    raise exception 'El descuento no puede ser negativo' using errcode = '22023';
  end if;

  update public.quotations set
    title           = p_quote ->> 'title',
    status          = v_status,
    issue_date      = (p_quote ->> 'issue_date')::date,
    valid_until     = (p_quote ->> 'valid_until')::date,
    discount        = v_discount,
    notes           = nullif(btrim(p_quote ->> 'notes'), ''),
    terms           = nullif(btrim(p_quote ->> 'terms'), ''),
    tax_rate        = coalesce((p_quote ->> 'tax_rate')::numeric, old.tax_rate),
    deposit_percent = coalesce((p_quote ->> 'deposit_percent')::numeric, old.deposit_percent),
    estimated_days  = nullif(p_quote ->> 'estimated_days', '')::int,
    opportunity_id  = case when p_quote ? 'opportunity_id' then nullif(p_quote ->> 'opportunity_id', '')::uuid else old.opportunity_id end,
    -- Subir el descuento invalida la autorización anterior
    discount_approved_by = case when v_discount > old.discount then null else old.discount_approved_by end,
    discount_approved_at = case when v_discount > old.discount then null else old.discount_approved_at end
  where id = p_id;

  delete from public.quotation_items where quotation_id = p_id;
  insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order, service_id, unit_cost, taxable, unit)
  select p_id,
         e.item ->> 'description',
         coalesce((e.item ->> 'quantity')::numeric, 1),
         coalesce((e.item ->> 'unit_price')::numeric, 0),
         (e.ord - 1)::int,
         nullif(e.item ->> 'service_id', '')::uuid,
         coalesce((e.item ->> 'unit_cost')::numeric, 0),
         coalesce((e.item ->> 'taxable')::boolean, true),
         nullif(btrim(e.item ->> 'unit'), '')
  from jsonb_array_elements(p_items) with ordinality as e(item, ord);

  -- Regla de descuentos: por encima del máximo hace falta autorización para enviarla o aceptarla
  select subtotal into v_sub from public.quotation_totals where quotation_id = p_id;
  if v_discount > v_sub then
    raise exception 'El descuento no puede superar el subtotal' using errcode = '22023';
  end if;
  select max_discount_percent into v_max from public.settings where id = 1;
  select discount_approved_at is not null into v_approved from public.quotations where id = p_id;
  if v_sub > 0 and v_discount > round(v_sub * coalesce(v_max, 0) / 100, 2) and not v_approved
     and v_status in ('enviada', 'aceptada') then
    raise exception 'El descuento supera el % %% permitido sin autorización. Guárdala como «Pendiente de revisión» para que la autorice quien tenga permiso de aprobar.', coalesce(v_max, 0)
      using errcode = '22023';
  end if;
end $$;
revoke all on function public.save_quotation(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_quotation(uuid, jsonb, jsonb) to authenticated;

create or replace function public.approve_quotation_discount(p_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.has_permission('cotizaciones.aprobar') then
    raise exception 'No tienes permiso para autorizar descuentos' using errcode = '42501';
  end if;
  update public.quotations
     set discount_approved_by = (select auth.uid()), discount_approved_at = now()
   where id = p_id and status not in ('aceptada', 'convertida');
  if not found then
    raise exception 'La cotización no existe o ya fue aceptada' using errcode = 'P0002';
  end if;
end $$;
revoke all on function public.approve_quotation_discount(uuid) from public, anon;
grant execute on function public.approve_quotation_discount(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Enlace público (sin cuenta). El token es un UUID aleatorio: quien lo
--    tiene puede ver esa cotización y responderla, nada más.
--    No expone costos, márgenes ni datos de otras cotizaciones.
-- ---------------------------------------------------------------------
create or replace function public.get_public_quotation(p_token uuid)
returns jsonb language plpgsql security definer
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare
  q public.quotations;
  v jsonb;
begin
  select * into q from public.quotations where public_token = p_token
    and status in ('enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'convertida');
  if not found then
    return null;
  end if;
  if q.status = 'enviada' then
    update public.quotations set status = 'vista', viewed_at = now() where id = q.id;
    q.status := 'vista';
  end if;

  select jsonb_build_object(
    'number', q.number, 'title', q.title, 'status', q.status,
    'issue_date', q.issue_date, 'valid_until', q.valid_until,
    'expired', q.valid_until < current_date,
    'notes', q.notes, 'terms', q.terms, 'estimated_days', q.estimated_days,
    'responded_at', q.responded_at, 'response_name', q.response_name,
    'client', (select jsonb_build_object('name', c.name, 'business_name', c.business_name) from public.clients c where c.id = q.client_id),
    'items', coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity, 'unit_price', i.unit_price, 'unit', i.unit, 'taxable', i.taxable) order by i.sort_order)
                       from public.quotation_items i where i.quotation_id = q.id), '[]'::jsonb),
    'totals', (select jsonb_build_object('subtotal', t.subtotal, 'discount', t.discount, 'taxable_base', t.taxable_base, 'tax_rate', t.tax_rate,
                                         'tax', t.tax, 'total', t.total, 'deposit_percent', t.deposit_percent, 'deposit', t.deposit)
               from public.quotation_totals t where t.quotation_id = q.id),
    'business', (select jsonb_build_object('name', s.business_name, 'owner', s.owner_name, 'whatsapp', s.whatsapp, 'email', s.email,
                                           'address', s.address, 'payment_info', s.payment_info)
                 from public.settings s where s.id = 1)
  ) into v;
  return v;
end $$;
revoke all on function public.get_public_quotation(uuid) from public;
grant execute on function public.get_public_quotation(uuid) to anon, authenticated;

create or replace function public.respond_public_quotation(p_token uuid, p_accept boolean, p_name text, p_note text default null)
returns jsonb language plpgsql security definer
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare
  q public.quotations;
  v_name text := btrim(coalesce(p_name, ''));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if char_length(v_name) < 3 or char_length(v_name) > 120 then
    raise exception 'Escribe tu nombre completo' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'El comentario es demasiado largo' using errcode = '22023';
  end if;
  select * into q from public.quotations where public_token = p_token for update;
  if not found or q.status not in ('enviada', 'vista', 'aceptada', 'rechazada', 'vencida', 'convertida') then
    raise exception 'Cotización no encontrada' using errcode = 'P0002';
  end if;
  if q.status = 'vencida' or (q.status in ('enviada', 'vista') and q.valid_until < current_date) then
    raise exception 'Esta cotización venció el %. Pide una actualizada.', to_char(q.valid_until, 'DD/MM/YYYY') using errcode = '22023';
  end if;
  if q.status not in ('enviada', 'vista') then
    raise exception 'Esta cotización ya fue respondida' using errcode = '22023';
  end if;

  update public.quotations
     set status = case when p_accept then 'aceptada' else 'rechazada' end,
         responded_at = now(), response_name = v_name, response_note = v_note,
         viewed_at = coalesce(viewed_at, now())
   where id = q.id;

  -- Aceptada: la oportunidad vinculada se gana
  if p_accept and q.opportunity_id is not null then
    update public.opportunities set stage = 'ganada' where id = q.opportunity_id and stage not in ('ganada', 'perdida');
  end if;

  return jsonb_build_object('status', case when p_accept then 'aceptada' else 'rechazada' end);
end $$;
revoke all on function public.respond_public_quotation(uuid, boolean, text, text) from public;
grant execute on function public.respond_public_quotation(uuid, boolean, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Duplicar, convertir en proyecto y crear desde el cotizador web
-- ---------------------------------------------------------------------
create or replace function public.duplicate_quotation(p_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  q public.quotations;
  v_days int;
  v_new uuid;
begin
  if not public.has_permission('cotizaciones.crear') then
    raise exception 'No tienes permiso para crear cotizaciones' using errcode = '42501';
  end if;
  select * into q from public.quotations where id = p_id;
  if not found then raise exception 'Cotización no encontrada' using errcode = 'P0002'; end if;
  select coalesce(quote_validity_days, 15) into v_days from public.settings where id = 1;

  insert into public.quotations (client_id, project_id, opportunity_id, title, status, issue_date, valid_until, discount, notes, terms, tax_rate, deposit_percent, estimated_days)
  values (q.client_id, q.project_id, q.opportunity_id, left(q.title || ' (copia)', 160), 'borrador', current_date, current_date + coalesce(v_days, 15),
          q.discount, q.notes, q.terms, q.tax_rate, q.deposit_percent, q.estimated_days)
  returning id into v_new;

  insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order, service_id, unit_cost, taxable, unit)
  select v_new, description, quantity, unit_price, sort_order, service_id, unit_cost, taxable, unit
  from public.quotation_items where quotation_id = p_id;
  return v_new;
end $$;
revoke all on function public.duplicate_quotation(uuid) from public, anon;
grant execute on function public.duplicate_quotation(uuid) to authenticated;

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
    return q.project_id;   -- idempotente
  end if;
  if q.status <> 'aceptada' then
    raise exception 'Solo una cotización aceptada se convierte en proyecto' using errcode = '22023';
  end if;
  select total into v_total from public.quotation_totals where quotation_id = p_id;

  if q.project_id is not null then
    update public.projects
       set agreed_amount = v_total,
           status = case when status in ('prospecto', 'cotizacion') then 'pendiente_anticipo' else status end
     where id = q.project_id
    returning id into v_project;
  end if;
  if v_project is null then
    insert into public.projects (client_id, name, status, agreed_amount, notes)
    values (q.client_id, q.title, 'pendiente_anticipo', v_total, format('Creado desde la cotización COT-%s', lpad(q.number::text, 4, '0')))
    returning id into v_project;
  end if;

  update public.quotations set status = 'convertida', project_id = v_project, converted_at = now() where id = p_id;
  if q.opportunity_id is not null then
    update public.opportunities set stage = 'ganada' where id = q.opportunity_id and stage not in ('ganada', 'perdida');
  end if;
  return v_project;
end $$;
revoke all on function public.convert_quotation_to_project(uuid) from public, anon;
grant execute on function public.convert_quotation_to_project(uuid) to authenticated;

-- Las partidas salen EXACTAMENTE de lo que calculó el cotizador web
-- (payload.lines de la solicitud): mismo motor, mismos importes.
create or replace function public.create_quotation_from_lead(p_lead uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  l public.leads;
  s public.settings;
  v_opp uuid;
  v_new uuid;
begin
  if not public.has_permission('cotizaciones.crear') then
    raise exception 'No tienes permiso para crear cotizaciones' using errcode = '42501';
  end if;
  select * into l from public.leads where id = p_lead;
  if not found then raise exception 'La solicitud no existe' using errcode = 'P0002'; end if;
  if l.client_id is null then
    perform public.convert_lead(p_lead, true);
    select * into l from public.leads where id = p_lead;
  end if;
  select id into v_opp from public.opportunities where lead_id = p_lead order by created_at limit 1;
  select * into s from public.settings where id = 1;

  insert into public.quotations (client_id, opportunity_id, title, status, issue_date, valid_until, terms, tax_rate, deposit_percent, notes)
  values (l.client_id, v_opp, left(coalesce(nullif(l.business_type, ''), 'Proyecto web') || ' · ' || l.name, 160), 'borrador',
          current_date, current_date + coalesce(s.quote_validity_days, 15), s.quote_terms,
          coalesce(s.itbis_rate, 18), coalesce(s.deposit_percent, 50),
          'Preparada a partir de la solicitud del cotizador web. Revisa las partidas marcadas «a evaluar».')
  returning id into v_new;

  if jsonb_typeof(l.payload -> 'lines') = 'array' and jsonb_array_length(l.payload -> 'lines') > 0 then
    insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order, taxable)
    select v_new,
           left(e.line ->> 'label' || case when e.line ->> 'amount' is null then ' (a evaluar)' else '' end, 300),
           1,
           coalesce((e.line ->> 'amount')::numeric, 0),
           (e.ord - 1)::int,
           true
    from jsonb_array_elements(l.payload -> 'lines') with ordinality as e(line, ord)
    where coalesce(e.line ->> 'label', '') <> '';
  else
    insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order)
    values (v_new, coalesce(nullif(l.business_type, ''), 'Proyecto web'), 1, coalesce(l.estimate_min, 0), 0);
  end if;
  return v_new;
end $$;
revoke all on function public.create_quotation_from_lead(uuid) from public, anon;
grant execute on function public.create_quotation_from_lead(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. RLS por permiso
-- ---------------------------------------------------------------------
alter table public.price_changes enable row level security;

do $$
declare t text;
begin
  foreach t in array array['quotations', 'quotation_items'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists quote_select on public.%I', t);
    execute format('drop policy if exists quote_insert on public.%I', t);
    execute format('drop policy if exists quote_update on public.%I', t);
    execute format('drop policy if exists quote_delete on public.%I', t);
    execute format('create policy quote_select on public.%I for select to authenticated using ((select public.has_permission(''cotizaciones.ver'')))', t);
  end loop;
end $$;
create policy quote_insert on public.quotations for insert to authenticated with check ((select public.has_permission('cotizaciones.crear')));
create policy quote_update on public.quotations for update to authenticated
  using ((select public.has_permission('cotizaciones.editar'))) with check ((select public.has_permission('cotizaciones.editar')));
create policy quote_delete on public.quotations for delete to authenticated using ((select public.has_permission('cotizaciones.eliminar')));
-- Las partidas se cambian al editar la cotización
create policy quote_insert on public.quotation_items for insert to authenticated with check ((select public.has_permission('cotizaciones.editar')));
create policy quote_update on public.quotation_items for update to authenticated
  using ((select public.has_permission('cotizaciones.editar'))) with check ((select public.has_permission('cotizaciones.editar')));
create policy quote_delete on public.quotation_items for delete to authenticated using ((select public.has_permission('cotizaciones.editar')));

-- Catálogo: lo lee quien cotiza; lo cambia quien configura
do $$
declare t text;
begin
  foreach t in array array['services', 'service_features'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('drop policy if exists catalog_select on public.%I', t);
    execute format('drop policy if exists catalog_insert on public.%I', t);
    execute format('drop policy if exists catalog_update on public.%I', t);
    execute format('drop policy if exists catalog_delete on public.%I', t);
    execute format('create policy catalog_select on public.%I for select to authenticated using ((select public.has_permission(''cotizaciones.ver'')) or (select public.has_permission(''configuracion.ver'')))', t);
    execute format('create policy catalog_insert on public.%I for insert to authenticated with check ((select public.has_permission(''configuracion.editar'')))', t);
    execute format('create policy catalog_update on public.%I for update to authenticated using ((select public.has_permission(''configuracion.editar''))) with check ((select public.has_permission(''configuracion.editar'')))', t);
    execute format('create policy catalog_delete on public.%I for delete to authenticated using ((select public.has_permission(''configuracion.eliminar'')))', t);
  end loop;
end $$;

-- Configuración: la leen quienes cotizan (vigencia, ITBIS, términos, datos del PDF)
drop policy if exists admin_all on public.settings;
drop policy if exists settings_select on public.settings;
drop policy if exists settings_insert on public.settings;
drop policy if exists settings_update on public.settings;
create policy settings_select on public.settings for select to authenticated
  using ((select public.has_permission('cotizaciones.ver')) or (select public.has_permission('configuracion.ver')));
create policy settings_insert on public.settings for insert to authenticated with check ((select public.has_permission('configuracion.editar')));
create policy settings_update on public.settings for update to authenticated
  using ((select public.has_permission('configuracion.editar'))) with check ((select public.has_permission('configuracion.editar')));

drop policy if exists price_changes_select on public.price_changes;
create policy price_changes_select on public.price_changes for select to authenticated
  using ((select public.has_permission('cotizaciones.ver')) or (select public.has_permission('configuracion.ver')));
revoke all on public.price_changes from anon;
revoke insert, update, delete, truncate on public.price_changes from authenticated;

-- ---------------------------------------------------------------------
-- 9. Dashboard: una cotización «vista» sigue abierta (esperando respuesta)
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
    'quotes_open',     (select count(*) from public.quotations where status in ('enviada', 'vista') and valid_until >= current_date),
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
