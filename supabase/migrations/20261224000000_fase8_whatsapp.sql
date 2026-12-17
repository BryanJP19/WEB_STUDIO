-- =====================================================================
-- Fase 8 · WhatsApp Cloud API: bandeja compartida en el panel
--
--   1. Permisos whatsapp.ver y whatsapp.editar (admin, comercial, soporte).
--   2. wa_conversations (una por número) y wa_messages (entrantes y salientes,
--      id de Meta único: los reintentos del webhook no duplican).
--   3. wa_ingest(payload): procesa el webhook de Meta (mensajes, estados de
--      entrega y ecos de la app del teléfono). Solo la llama la Edge Function
--      whatsapp-webhook con la service key, después de verificar la firma.
--      Un número desconocido crea una solicitud (lead) con origen «whatsapp»;
--      uno conocido se enlaza a su cliente o solicitud.
--   4. wa_queue_reply / wa_mark_result: el panel responde a través de la Edge
--      Function whatsapp-send. La base valida el permiso y la ventana de 24 h
--      de WhatsApp; el token de Meta nunca llega al navegador.
--   5. leads.source admite 'whatsapp' (el formulario público no puede usarlo).
--   6. dashboard_summary(): conversaciones sin leer y sin responder.
--
-- Aditiva: el código actual sigue funcionando. Sin secretos configurados en
-- las Edge Functions, nada se conecta a Meta y la bandeja queda vacía.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Permisos
-- ---------------------------------------------------------------------
insert into public.permissions (code, module, action, description) values
  ('whatsapp.ver',       'whatsapp', 'ver',       'Ver las conversaciones de WhatsApp del negocio.'),
  ('whatsapp.editar', 'whatsapp', 'editar', 'Responder, asignar y cerrar conversaciones de WhatsApp.')
on conflict (code) do update set description = excluded.description;

insert into public.role_permissions (role_code, permission_code) values
  ('admin', 'whatsapp.ver'), ('admin', 'whatsapp.editar'),
  ('comercial', 'whatsapp.ver'), ('comercial', 'whatsapp.editar'),
  ('soporte', 'whatsapp.ver'), ('soporte', 'whatsapp.editar')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 2. Solicitudes que llegan por WhatsApp
-- ---------------------------------------------------------------------
alter table public.leads drop constraint if exists leads_source_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leads_source_chk') then
    alter table public.leads add constraint leads_source_chk check (source in ('contacto', 'cotizador', 'plantilla', 'whatsapp'));
  end if;
end $$;
-- El formulario público no puede hacerse pasar por WhatsApp
drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads for insert to anon, authenticated
  with check (status = 'nuevo' and client_id is null and source <> 'whatsapp');

-- ---------------------------------------------------------------------
-- 3. Conversaciones y mensajes
-- ---------------------------------------------------------------------
create table if not exists public.wa_conversations (
  id                uuid primary key default gen_random_uuid(),
  wa_id             text not null unique check (wa_id ~ '^[0-9]{7,15}$'),
  profile_name      text check (profile_name is null or char_length(profile_name) <= 120),
  client_id         uuid references public.clients (id) on delete set null,
  lead_id           uuid references public.leads (id) on delete set null,
  assignee_id       uuid references public.profiles (id) on delete set null,
  status            text not null default 'abierta' check (status in ('abierta', 'cerrada')),
  unread            int not null default 0 check (unread >= 0),
  last_message_at   timestamptz,
  last_inbound_at   timestamptz,
  last_outbound_at  timestamptz,
  last_preview      text check (last_preview is null or char_length(last_preview) <= 160),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists wa_conversations_list_idx on public.wa_conversations (status, last_message_at desc);
create index if not exists wa_conversations_client_idx on public.wa_conversations (client_id);
create index if not exists wa_conversations_lead_idx on public.wa_conversations (lead_id);
create index if not exists wa_conversations_assignee_idx on public.wa_conversations (assignee_id);

create table if not exists public.wa_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.wa_conversations (id) on delete cascade,
  wa_message_id    text unique check (wa_message_id is null or char_length(wa_message_id) <= 200),
  direction        text not null check (direction in ('entrante', 'saliente')),
  kind             text not null default 'texto'
                   check (kind in ('texto', 'imagen', 'audio', 'video', 'documento', 'sticker', 'ubicacion', 'contacto', 'reaccion', 'boton', 'plantilla', 'otro')),
  body             text check (body is null or char_length(body) <= 4096),
  status           text not null check (status in ('recibido', 'pendiente', 'enviado', 'entregado', 'leido', 'fallido')),
  error            text check (error is null or char_length(error) <= 500),
  author_id        uuid references public.profiles (id) on delete set null,
  sent_at          timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  constraint wa_messages_dir_chk check (
    (direction = 'entrante' and status = 'recibido' and author_id is null)
    or (direction = 'saliente' and status <> 'recibido'))
);
create index if not exists wa_messages_conv_idx on public.wa_messages (conversation_id, sent_at);
create index if not exists wa_messages_author_idx on public.wa_messages (author_id);

drop trigger if exists set_updated_at on public.wa_conversations;
create trigger set_updated_at before update on public.wa_conversations for each row execute function public.set_updated_at();

-- ¿Puede esa persona atender WhatsApp? (para asignarle conversaciones)
create or replace function public.wa_can_attend(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
                 where p.id = p_user
                   and (p.role in ('superadmin', 'admin')
                        or exists (select 1 from public.role_permissions rp
                                   where rp.role_code = p.role and rp.permission_code = 'whatsapp.ver')))
$$;
revoke all on function public.wa_can_attend(uuid) from public, anon;
grant execute on function public.wa_can_attend(uuid) to authenticated;

-- Invoker a propósito: current_user es 'authenticated' cuando el cambio viene
-- de la API, y el dueño de la función cuando viene del webhook o de una RPC.
create or replace function public.wa_conversation_rules()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.assignee_id is not null and new.assignee_id is distinct from old.assignee_id
     and not public.wa_can_attend(new.assignee_id) then
    raise exception 'La conversación solo se asigna a alguien del equipo con acceso a WhatsApp' using errcode = '22023';
  end if;
  if current_user = 'authenticated' and new.unread is distinct from old.unread and new.unread <> 0 then
    raise exception 'Solo se puede marcar como leída' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.wa_conversation_rules() from public, anon;
drop trigger if exists wa_conversation_rules on public.wa_conversations;
create trigger wa_conversation_rules before update on public.wa_conversations
  for each row execute function public.wa_conversation_rules();

alter table public.wa_conversations enable row level security;
alter table public.wa_messages enable row level security;

drop policy if exists wac_select on public.wa_conversations;
drop policy if exists wac_update on public.wa_conversations;
create policy wac_select on public.wa_conversations for select to authenticated using ((select public.has_permission('whatsapp.ver')));
create policy wac_update on public.wa_conversations for update to authenticated
  using ((select public.has_permission('whatsapp.editar'))) with check ((select public.has_permission('whatsapp.editar')));
drop policy if exists wam_select on public.wa_messages;
create policy wam_select on public.wa_messages for select to authenticated using ((select public.has_permission('whatsapp.ver')));

-- El equipo solo cambia responsable, estado, enlaces y el contador (a cero);
-- todo lo demás lo escribe el webhook. Los mensajes no se tocan desde la API.
revoke all on public.wa_conversations, public.wa_messages from anon;
revoke insert, update, delete, truncate on public.wa_conversations, public.wa_messages from authenticated;
grant select on public.wa_conversations, public.wa_messages to authenticated;
grant update (assignee_id, status, client_id, lead_id, unread) on public.wa_conversations to authenticated;

-- ---------------------------------------------------------------------
-- 4. Entrada desde Meta (solo service_role)
-- ---------------------------------------------------------------------
create or replace function public.wa_kind(p_type text)
returns text language sql immutable set search_path = '' as $$
  select case p_type
    when 'text' then 'texto' when 'image' then 'imagen' when 'audio' then 'audio' when 'voice' then 'audio'
    when 'video' then 'video' when 'document' then 'documento' when 'sticker' then 'sticker'
    when 'location' then 'ubicacion' when 'contacts' then 'contacto' when 'reaction' then 'reaccion'
    when 'button' then 'boton' when 'interactive' then 'boton' when 'template' then 'plantilla'
    else 'otro' end
$$;

-- Texto legible de un mensaje de Meta (null si no tiene)
create or replace function public.wa_body(m jsonb)
returns text language sql immutable set search_path = '' as $$
  select left(nullif(btrim(coalesce(
    m #>> '{text,body}',
    m #>> '{image,caption}', m #>> '{video,caption}', m #>> '{document,caption}',
    m #>> '{document,filename}',
    m #>> '{button,text}',
    m #>> '{interactive,button_reply,title}', m #>> '{interactive,list_reply,title}',
    m #>> '{reaction,emoji}',
    case when m ? 'location' then concat_ws(' ', m #>> '{location,name}', m #>> '{location,address}',
                                            '(' || (m #>> '{location,latitude}') || ', ' || (m #>> '{location,longitude}') || ')') end,
    m #>> '{contacts,0,name,formatted_name}',
    ''
  )), ''), 4096)
$$;

create or replace function public.wa_status_rank(p text)
returns int language sql immutable set search_path = '' as $$
  select case p when 'pendiente' then 0 when 'enviado' then 1 when 'entregado' then 2 when 'leido' then 3 else -1 end
$$;

-- Busca o crea la conversación de un número y la enlaza a su cliente o solicitud
create or replace function public.wa_conversation_for(p_wa text, p_name text, p_first_text text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_conv public.wa_conversations;
  v_client uuid;
  v_lead uuid;
  v_name text := nullif(left(btrim(coalesce(p_name, '')), 120), '');
begin
  insert into public.wa_conversations (wa_id, profile_name) values (p_wa, v_name)
  on conflict (wa_id) do update set profile_name = coalesce(excluded.profile_name, public.wa_conversations.profile_name)
  returning * into v_conv;
  v_id := v_conv.id;
  if v_conv.client_id is not null or v_conv.lead_id is not null then
    return v_id;
  end if;

  select id into v_client from public.clients
   where public.phone_digits(phone) = public.phone_digits(p_wa) order by created_at limit 1;
  if v_client is null then
    select id into v_lead from public.leads
     where public.phone_digits(phone) = public.phone_digits(p_wa) order by created_at desc limit 1;
    if v_lead is null then
      insert into public.leads (request_id, source, name, phone, message)
      values ('wa-' || p_wa, 'whatsapp',
              case when char_length(coalesce(v_name, '')) >= 2 then v_name else 'WhatsApp +' || p_wa end,
              '+' || p_wa, left(p_first_text, 3000))
      on conflict (request_id) do nothing
      returning id into v_lead;
      if v_lead is null then
        select id into v_lead from public.leads where request_id = 'wa-' || p_wa;
      end if;
    end if;
  end if;
  update public.wa_conversations set client_id = v_client, lead_id = v_lead where id = v_id;
  return v_id;
end $$;
revoke all on function public.wa_conversation_for(text, text, text) from public, anon, authenticated;

create or replace function public.wa_ingest(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ch jsonb;
  v jsonb;
  m jsonb;
  s jsonb;
  v_wa text;
  v_conv uuid;
  v_msg uuid;
  v_at timestamptz;
  v_body text;
  v_kind text;
  v_in int := 0;
  v_out int := 0;
  v_st int := 0;
begin
  if coalesce(p_payload ->> 'object', '') <> 'whatsapp_business_account' then
    raise exception 'Evento que no es de WhatsApp' using errcode = '22023';
  end if;

  for ch in
    select c from jsonb_array_elements(coalesce(p_payload -> 'entry', '[]')) e,
                  jsonb_array_elements(coalesce(e -> 'changes', '[]')) c
  loop
    v := ch -> 'value';

    -- Mensajes del cliente
    if ch ->> 'field' = 'messages' then
      for m in select x from jsonb_array_elements(coalesce(v -> 'messages', '[]')) x loop
        v_wa := regexp_replace(coalesce(m ->> 'from', ''), '\D', '', 'g');
        continue when v_wa !~ '^[0-9]{7,15}$' or coalesce(m ->> 'id', '') = '';
        v_body := public.wa_body(m);
        v_kind := public.wa_kind(m ->> 'type');
        v_at := coalesce(to_timestamp(nullif(m ->> 'timestamp', '')::bigint), now());
        v_conv := public.wa_conversation_for(
          v_wa,
          (select c2 #>> '{profile,name}' from jsonb_array_elements(coalesce(v -> 'contacts', '[]')) c2
            where regexp_replace(coalesce(c2 ->> 'wa_id', ''), '\D', '', 'g') = v_wa limit 1),
          v_body);
        insert into public.wa_messages (conversation_id, wa_message_id, direction, kind, body, status, sent_at)
        values (v_conv, left(m ->> 'id', 200), 'entrante', v_kind, v_body, 'recibido', v_at)
        on conflict (wa_message_id) do nothing
        returning id into v_msg;
        if v_msg is not null then
          v_in := v_in + 1;
          update public.wa_conversations
             set unread = unread + 1, status = 'abierta',
                 last_inbound_at = greatest(coalesce(last_inbound_at, v_at), v_at),
                 last_message_at = greatest(coalesce(last_message_at, v_at), v_at),
                 last_preview = left(coalesce(v_body, '[' || v_kind || ']'), 160)
           where id = v_conv;
        end if;
      end loop;

      -- Estados de lo que enviamos
      for s in select x from jsonb_array_elements(coalesce(v -> 'statuses', '[]')) x loop
        update public.wa_messages
           set status = case s ->> 'status' when 'sent' then 'enviado' when 'delivered' then 'entregado'
                                            when 'read' then 'leido' else 'fallido' end,
               error = case when s ->> 'status' = 'failed'
                            then left(coalesce(s #>> '{errors,0,error_data,details}', s #>> '{errors,0,title}', s #>> '{errors,0,message}', 'Meta no pudo entregar el mensaje'), 500)
                            else error end
         where wa_message_id = s ->> 'id' and direction = 'saliente'
           and s ->> 'status' in ('sent', 'delivered', 'read', 'failed')
           and (case when s ->> 'status' = 'failed' then status <> 'leido'
                     else public.wa_status_rank(case s ->> 'status' when 'sent' then 'enviado' when 'delivered' then 'entregado' else 'leido' end)
                          > public.wa_status_rank(status) end);
        if found then v_st := v_st + 1; end if;
      end loop;

    -- Lo que el negocio escribe desde la app del teléfono (coexistencia)
    elsif ch ->> 'field' = 'smb_message_echoes' then
      for m in select x from jsonb_array_elements(coalesce(v -> 'message_echoes', '[]')) x loop
        v_wa := regexp_replace(coalesce(m ->> 'to', ''), '\D', '', 'g');
        continue when v_wa !~ '^[0-9]{7,15}$' or coalesce(m ->> 'id', '') = '';
        v_body := public.wa_body(m);
        v_kind := public.wa_kind(m ->> 'type');
        v_at := coalesce(to_timestamp(nullif(m ->> 'timestamp', '')::bigint), now());
        v_conv := public.wa_conversation_for(v_wa, null, null);
        insert into public.wa_messages (conversation_id, wa_message_id, direction, kind, body, status, sent_at)
        values (v_conv, left(m ->> 'id', 200), 'saliente', v_kind, v_body, 'enviado', v_at)
        on conflict (wa_message_id) do nothing
        returning id into v_msg;
        if v_msg is not null then
          v_out := v_out + 1;
          update public.wa_conversations
             set unread = 0,
                 last_outbound_at = greatest(coalesce(last_outbound_at, v_at), v_at),
                 last_message_at = greatest(coalesce(last_message_at, v_at), v_at),
                 last_preview = left(coalesce(v_body, '[' || v_kind || ']'), 160)
           where id = v_conv;
        end if;
      end loop;
    end if;
  end loop;

  return jsonb_build_object('received', v_in, 'echoes', v_out, 'statuses', v_st);
end $$;
revoke all on function public.wa_ingest(jsonb) from public, anon, authenticated;
grant execute on function public.wa_ingest(jsonb) to service_role;

-- ---------------------------------------------------------------------
-- 5. Respuesta desde el panel
-- ---------------------------------------------------------------------
-- Valida y deja el mensaje «pendiente»; la Edge Function lo envía a Meta.
create or replace function public.wa_queue_reply(p_conversation uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.wa_conversations;
  v_body text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  if not public.has_permission('whatsapp.editar') then
    raise exception 'No tienes permiso para responder por WhatsApp' using errcode = '42501';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 4096 then
    raise exception 'Escribe tu mensaje (máximo 4 096 caracteres)' using errcode = '22023';
  end if;
  select * into c from public.wa_conversations where id = p_conversation for update;
  if not found then raise exception 'Conversación no encontrada' using errcode = 'P0002'; end if;
  if c.last_inbound_at is null or c.last_inbound_at < now() - interval '24 hours' then
    raise exception 'Pasaron más de 24 horas desde el último mensaje del cliente. WhatsApp solo permite escribirle con una plantilla aprobada por Meta.'
      using errcode = '22023';
  end if;
  insert into public.wa_messages (conversation_id, direction, kind, body, status, author_id)
  values (c.id, 'saliente', 'texto', v_body, 'pendiente', (select auth.uid()))
  returning id into v_id;
  update public.wa_conversations
     set unread = 0, last_outbound_at = now(), last_message_at = now(), last_preview = left(v_body, 160),
         assignee_id = coalesce(assignee_id, (select auth.uid()))
   where id = c.id;
  return jsonb_build_object('id', v_id, 'to', c.wa_id, 'body', v_body);
end $$;
revoke all on function public.wa_queue_reply(uuid, text) from public, anon;
grant execute on function public.wa_queue_reply(uuid, text) to authenticated;

-- Resultado del envío a Meta (solo la Edge Function, con la service key)
create or replace function public.wa_mark_result(p_id uuid, p_wa_message_id text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.wa_messages
     set wa_message_id = case when p_error is null then left(p_wa_message_id, 200) else wa_message_id end,
         status = case when p_error is null then 'enviado' else 'fallido' end,
         error = case when p_error is null then null else left(p_error, 500) end
   where id = p_id and direction = 'saliente' and status = 'pendiente';
end $$;
revoke all on function public.wa_mark_result(uuid, text, text) from public, anon, authenticated;
grant execute on function public.wa_mark_result(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 6. Dashboard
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
    'whatsapp_unread', (select count(*) from public.wa_conversations where unread > 0 and status = 'abierta'),
    'whatsapp_unanswered', (select count(*) from public.wa_conversations
                             where status = 'abierta' and last_inbound_at > now() - interval '24 hours'
                               and (last_outbound_at is null or last_outbound_at < last_inbound_at)),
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
