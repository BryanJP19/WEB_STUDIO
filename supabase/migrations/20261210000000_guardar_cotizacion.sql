-- =====================================================================
-- Guardado atómico de cotizaciones
-- ---------------------------------------------------------------------
-- Antes, el panel actualizaba la cabecera, borraba las partidas y luego
-- insertaba las nuevas en tres peticiones separadas: si la última fallaba
-- (red, validación), la cotización quedaba sin partidas.
-- Esta función hace las tres cosas en UNA transacción: o se guarda todo
-- o no cambia nada. Es SECURITY INVOKER: se aplican las políticas RLS del
-- usuario que llama (solo administradores pueden escribir cotizaciones).
-- Idempotente: se puede ejecutar varias veces.
-- =====================================================================

create or replace function public.save_quotation(p_id uuid, p_quote jsonb, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Las partidas deben enviarse como lista' using errcode = '22023';
  end if;

  update public.quotations set
    title       = p_quote ->> 'title',
    status      = p_quote ->> 'status',
    issue_date  = (p_quote ->> 'issue_date')::date,
    valid_until = (p_quote ->> 'valid_until')::date,
    discount    = coalesce((p_quote ->> 'discount')::numeric, 0),
    notes       = nullif(btrim(p_quote ->> 'notes'), ''),
    terms       = nullif(btrim(p_quote ->> 'terms'), '')
  where id = p_id;
  if not found then
    raise exception 'Cotización no encontrada' using errcode = 'P0002';
  end if;

  delete from public.quotation_items where quotation_id = p_id;

  insert into public.quotation_items (quotation_id, description, quantity, unit_price, sort_order)
  select p_id,
         e.item ->> 'description',
         coalesce((e.item ->> 'quantity')::numeric, 1),
         coalesce((e.item ->> 'unit_price')::numeric, 0),
         (e.ord - 1)::int
  from jsonb_array_elements(p_items) with ordinality as e(item, ord);
end $$;

revoke all on function public.save_quotation(uuid, jsonb, jsonb) from public;
revoke all on function public.save_quotation(uuid, jsonb, jsonb) from anon;
grant execute on function public.save_quotation(uuid, jsonb, jsonb) to authenticated;
