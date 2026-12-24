-- =====================================================================
-- Fase 9 · Web Studio AI: asistentes de ventas (web), soporte (portal) y
-- panel interno, con centro de control.
--
--   1. ai_agents: un registro por asistente, APAGADO por defecto, con límite
--      diario y notas del negocio. Solo ia.administrar los cambia.
--   2. ai_conversations / ai_messages / ai_tool_logs / ai_usage: historial,
--      herramientas usadas y consumo diario. Nadie escribe en ellas desde la
--      API: solo la Edge Function ai-chat con la service key, a través de
--      ai_begin / ai_finish / ai_create_lead / ai_link_ticket.
--   3. Las herramientas de la IA leen datos con los permisos de quien
--      pregunta (RLS): el asistente nunca ve más que la persona.
--   4. Límites: por asistente y día, por conversación y por visitante.
--   5. leads.source admite 'chat_ia' (solo la crea la Edge Function).
--   6. ia.ver para todos los roles del panel (el asistente respeta sus permisos).
--
-- Aditiva. Con los asistentes apagados (estado inicial) no cambia nada visible.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Permisos: usar el asistente interno respeta los permisos de cada rol
-- ---------------------------------------------------------------------
insert into public.role_permissions (role_code, permission_code) values
  ('admin', 'ia.ver'), ('admin', 'ia.administrar'),
  ('finanzas', 'ia.ver'), ('desarrollador', 'ia.ver'), ('soporte', 'ia.ver')
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 2. Solicitudes desde el chat
-- ---------------------------------------------------------------------
alter table public.leads drop constraint if exists leads_source_chk;
alter table public.leads add constraint leads_source_chk
  check (source in ('contacto', 'cotizador', 'plantilla', 'whatsapp', 'chat_ia'));
drop policy if exists leads_public_insert on public.leads;
create policy leads_public_insert on public.leads for insert to anon, authenticated
  with check (status = 'nuevo' and client_id is null and source not in ('whatsapp', 'chat_ia'));

-- ---------------------------------------------------------------------
-- 3. Asistentes
-- ---------------------------------------------------------------------
create table if not exists public.ai_agents (
  code          text primary key check (code in ('ventas', 'soporte', 'panel')),
  name          text not null check (char_length(name) between 2 and 80),
  enabled       boolean not null default false,
  daily_limit   int not null default 200 check (daily_limit between 1 and 10000),
  instructions  text check (instructions is null or char_length(instructions) <= 4000),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null
);
insert into public.ai_agents (code, name, daily_limit) values
  ('ventas', 'Asistente de ventas (web)', 300),
  ('soporte', 'Asistente de soporte (portal)', 200),
  ('panel', 'Asistente del panel', 200)
on conflict (code) do nothing;

create table if not exists public.ai_conversations (
  id             uuid primary key default gen_random_uuid(),
  agent          text not null references public.ai_agents (code),
  user_id        uuid references public.profiles (id) on delete set null,
  client_id      uuid references public.clients (id) on delete set null,
  visitor_hash   text check (visitor_hash is null or visitor_hash ~ '^[0-9a-f]{64}$'),
  ip_hash        text check (ip_hash is null or ip_hash ~ '^[0-9a-f]{64}$'),
  lead_id        uuid references public.leads (id) on delete set null,
  ticket_id      uuid references public.support_tickets (id) on delete set null,
  status         text not null default 'activa' check (status in ('activa', 'derivada', 'cerrada')),
  title          text check (title is null or char_length(title) <= 120),
  message_count  int not null default 0 check (message_count >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint ai_conversations_owner_chk check (
    (agent = 'ventas' and visitor_hash is not null and user_id is null)
    or (agent = 'soporte' and client_id is not null and user_id is not null)
    or (agent = 'panel' and user_id is not null and client_id is null))
);
create index if not exists ai_conversations_agent_idx on public.ai_conversations (agent, updated_at desc);
create index if not exists ai_conversations_user_idx on public.ai_conversations (user_id);
create index if not exists ai_conversations_client_idx on public.ai_conversations (client_id);
create index if not exists ai_conversations_ip_idx on public.ai_conversations (ip_hash, created_at);
create index if not exists ai_conversations_lead_idx on public.ai_conversations (lead_id);
create index if not exists ai_conversations_ticket_idx on public.ai_conversations (ticket_id);

create table if not exists public.ai_messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.ai_conversations (id) on delete cascade,
  role             text not null check (role in ('user', 'assistant')),
  content          text not null check (char_length(content) between 1 and 8000),
  tools            text[] not null default '{}',
  tokens_in        int not null default 0 check (tokens_in >= 0),
  tokens_out       int not null default 0 check (tokens_out >= 0),
  created_at       timestamptz not null default now()
);
create index if not exists ai_messages_conv_idx on public.ai_messages (conversation_id, created_at);

create table if not exists public.ai_tool_logs (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.ai_conversations (id) on delete cascade,
  tool             text not null check (char_length(tool) <= 60),
  args             jsonb check (args is null or pg_column_size(args) <= 4000),
  ok               boolean not null,
  error            text check (error is null or char_length(error) <= 500),
  ms               int check (ms is null or ms >= 0),
  created_at       timestamptz not null default now()
);
create index if not exists ai_tool_logs_conv_idx on public.ai_tool_logs (conversation_id, created_at);

create table if not exists public.ai_usage (
  day         date not null,
  agent       text not null references public.ai_agents (code),
  requests    int not null default 0,
  tokens_in   bigint not null default 0,
  tokens_out  bigint not null default 0,
  primary key (day, agent)
);

drop trigger if exists set_updated_at on public.ai_conversations;
create trigger set_updated_at before update on public.ai_conversations for each row execute function public.set_updated_at();
drop trigger if exists log_activity on public.ai_agents;
create trigger log_activity after insert or update or delete on public.ai_agents for each row execute function public.log_activity();

alter table public.ai_agents enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_tool_logs enable row level security;
alter table public.ai_usage enable row level security;

-- Configuración: la ven quienes usan o administran la IA; la cambia ia.administrar
drop policy if exists aia_select on public.ai_agents;
drop policy if exists aia_update on public.ai_agents;
create policy aia_select on public.ai_agents for select to authenticated
  using ((select public.has_permission('ia.ver')) or (select public.has_permission('ia.administrar')));
create policy aia_update on public.ai_agents for update to authenticated
  using ((select public.has_permission('ia.administrar'))) with check ((select public.has_permission('ia.administrar')));

-- Conversaciones: cada persona ve las suyas del panel; ia.administrar ve todas
drop policy if exists aic_select on public.ai_conversations;
create policy aic_select on public.ai_conversations for select to authenticated
  using ((select public.has_permission('ia.administrar'))
         or (agent = 'panel' and user_id = (select auth.uid())));
drop policy if exists aim_select on public.ai_messages;
create policy aim_select on public.ai_messages for select to authenticated
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id
                 and ((select public.has_permission('ia.administrar'))
                      or (c.agent = 'panel' and c.user_id = (select auth.uid())))));
drop policy if exists ait_select on public.ai_tool_logs;
create policy ait_select on public.ai_tool_logs for select to authenticated using ((select public.has_permission('ia.administrar')));
drop policy if exists aiu_select on public.ai_usage;
create policy aiu_select on public.ai_usage for select to authenticated using ((select public.has_permission('ia.administrar')));

revoke all on public.ai_agents, public.ai_conversations, public.ai_messages, public.ai_tool_logs, public.ai_usage from anon;
revoke insert, update, delete, truncate on public.ai_agents, public.ai_conversations, public.ai_messages, public.ai_tool_logs, public.ai_usage from authenticated;
grant select on public.ai_agents, public.ai_conversations, public.ai_messages, public.ai_tool_logs, public.ai_usage to authenticated;
grant update (enabled, daily_limit, instructions) on public.ai_agents to authenticated;

create or replace function public.ai_agents_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end $$;
revoke all on function public.ai_agents_stamp() from public, anon, authenticated;
drop trigger if exists ai_agents_stamp on public.ai_agents;
create trigger ai_agents_stamp before update on public.ai_agents for each row execute function public.ai_agents_stamp();

-- ---------------------------------------------------------------------
-- 4. Estado público (qué asistentes están encendidos; nada más)
-- ---------------------------------------------------------------------
create or replace function public.ai_public_status()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(code, enabled), '{}'::jsonb) from public.ai_agents
$$;
revoke all on function public.ai_public_status() from public;
grant execute on function public.ai_public_status() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Operaciones de la Edge Function (solo service_role)
-- ---------------------------------------------------------------------
-- Abre o continúa una conversación, aplica límites, guarda el mensaje del
-- usuario y devuelve el historial reciente y la configuración del asistente.
create or replace function public.ai_begin(
  p_agent text, p_conversation uuid, p_user uuid, p_client uuid,
  p_visitor_hash text, p_ip_hash text, p_message text)
returns jsonb language plpgsql security definer
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare
  a public.ai_agents;
  c public.ai_conversations;
  v_msg text := btrim(coalesce(p_message, ''));
  v_used int;
begin
  select * into a from public.ai_agents where code = p_agent;
  if not found then raise exception 'Asistente desconocido' using errcode = '22023'; end if;
  if not a.enabled then raise exception 'AI_DISABLED' using errcode = '42501'; end if;
  if char_length(v_msg) < 1 or char_length(v_msg) > 2000 then
    raise exception 'Escribe tu mensaje (máximo 2 000 caracteres)' using errcode = '22023';
  end if;

  select coalesce(requests, 0) into v_used from public.ai_usage where day = current_date and agent = p_agent;
  if coalesce(v_used, 0) >= a.daily_limit then raise exception 'AI_DAILY_LIMIT' using errcode = '54000'; end if;

  -- Visitantes de la web: máximo 40 preguntas en 24 h desde la misma conexión
  if p_agent = 'ventas' and p_ip_hash is not null and (
       select coalesce(sum(message_count), 0) from public.ai_conversations
        where ip_hash = p_ip_hash and created_at > now() - interval '24 hours') >= 80 then
    raise exception 'AI_VISITOR_LIMIT' using errcode = '54000';
  end if;

  if p_conversation is not null then
    select * into c from public.ai_conversations where id = p_conversation for update;
    if not found
       or c.agent <> p_agent
       or (p_agent = 'ventas' and c.visitor_hash is distinct from p_visitor_hash)
       or (p_agent = 'soporte' and (c.client_id is distinct from p_client or c.user_id is distinct from p_user))
       or (p_agent = 'panel' and c.user_id is distinct from p_user) then
      raise exception 'Conversación no encontrada' using errcode = 'P0002';
    end if;
    if c.message_count >= 60 then raise exception 'AI_CONVERSATION_LIMIT' using errcode = '54000'; end if;
  else
    insert into public.ai_conversations (agent, user_id, client_id, visitor_hash, ip_hash, title)
    values (p_agent,
            case when p_agent = 'ventas' then null else p_user end,
            case when p_agent = 'soporte' then p_client end,
            case when p_agent = 'ventas' then p_visitor_hash end,
            p_ip_hash, left(v_msg, 120))
    returning * into c;
  end if;

  insert into public.ai_messages (conversation_id, role, content) values (c.id, 'user', v_msg);
  update public.ai_conversations set message_count = message_count + 1 where id = c.id;
  insert into public.ai_usage (day, agent, requests) values (current_date, p_agent, 1)
  on conflict (day, agent) do update set requests = public.ai_usage.requests + 1;

  return jsonb_build_object(
    'conversation_id', c.id,
    'instructions', a.instructions,
    'status', c.status,
    'lead_id', c.lead_id,
    'ticket_id', c.ticket_id,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('role', m.role, 'content', m.content) order by m.created_at)
      from (select role, content, created_at from public.ai_messages
            where conversation_id = c.id order by created_at desc limit 21) m), '[]'::jsonb));
end $$;
revoke all on function public.ai_begin(text, uuid, uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.ai_begin(text, uuid, uuid, uuid, text, text, text) to service_role;

-- Guarda la respuesta, las herramientas usadas y el consumo
create or replace function public.ai_finish(
  p_conversation uuid, p_reply text, p_tools text[], p_tokens_in int, p_tokens_out int, p_logs jsonb)
returns void language plpgsql security definer
  set search_path = ''
  set timezone = 'America/Santo_Domingo'
as $$
declare
  c public.ai_conversations;
  l jsonb;
begin
  select * into c from public.ai_conversations where id = p_conversation for update;
  if not found then raise exception 'Conversación no encontrada' using errcode = 'P0002'; end if;
  insert into public.ai_messages (conversation_id, role, content, tools, tokens_in, tokens_out)
  values (c.id, 'assistant', left(coalesce(nullif(btrim(p_reply), ''), '(sin respuesta)'), 8000),
          coalesce(p_tools, '{}'), greatest(coalesce(p_tokens_in, 0), 0), greatest(coalesce(p_tokens_out, 0), 0));
  update public.ai_conversations set message_count = message_count + 1 where id = c.id;
  for l in select x from jsonb_array_elements(coalesce(p_logs, '[]'::jsonb)) x limit 20 loop
    insert into public.ai_tool_logs (conversation_id, tool, args, ok, error, ms)
    values (c.id, left(coalesce(l ->> 'tool', '?'), 60),
            case when pg_column_size(l -> 'args') <= 4000 then l -> 'args' end,
            coalesce((l ->> 'ok')::boolean, false), left(l ->> 'error', 500), nullif(l ->> 'ms', '')::int);
  end loop;
  update public.ai_usage
     set tokens_in = tokens_in + greatest(coalesce(p_tokens_in, 0), 0),
         tokens_out = tokens_out + greatest(coalesce(p_tokens_out, 0), 0)
   where day = current_date and agent = c.agent;
end $$;
revoke all on function public.ai_finish(uuid, text, text[], int, int, jsonb) from public, anon, authenticated;
grant execute on function public.ai_finish(uuid, text, text[], int, int, jsonb) to service_role;

-- El visitante deja sus datos: una sola solicitud por conversación.
-- La estimación la calcula la Edge Function con el motor del cotizador (no la IA).
create or replace function public.ai_create_lead(
  p_conversation uuid, p_name text, p_phone text, p_email text, p_message text,
  p_business_type text, p_estimate_min numeric, p_estimate_max numeric, p_payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c public.ai_conversations;
  v_lead uuid;
  v_name text := left(btrim(coalesce(p_name, '')), 120);
  v_phone text := left(btrim(coalesce(p_phone, '')), 25);
begin
  select * into c from public.ai_conversations where id = p_conversation and agent = 'ventas' for update;
  if not found then raise exception 'Conversación no encontrada' using errcode = 'P0002'; end if;
  if c.lead_id is not null then return c.lead_id; end if;
  if char_length(v_name) < 2 then raise exception 'Falta el nombre' using errcode = '22023'; end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then raise exception 'Falta un teléfono válido' using errcode = '22023'; end if;
  insert into public.leads (request_id, source, name, phone, email, message, business_type, estimate_min, estimate_max, payload)
  values ('ia-' || c.id::text, 'chat_ia', v_name, v_phone,
          nullif(left(btrim(coalesce(p_email, '')), 160), ''),
          nullif(left(btrim(coalesce(p_message, '')), 3000), ''),
          nullif(left(btrim(coalesce(p_business_type, '')), 120), ''),
          case when p_estimate_min >= 0 then p_estimate_min end,
          case when p_estimate_max >= 0 then p_estimate_max end,
          case when pg_column_size(p_payload) <= 16000 then p_payload end)
  on conflict (request_id) do nothing
  returning id into v_lead;
  if v_lead is null then select id into v_lead from public.leads where request_id = 'ia-' || c.id::text; end if;
  update public.ai_conversations set lead_id = v_lead where id = c.id;
  return v_lead;
end $$;
revoke all on function public.ai_create_lead(uuid, text, text, text, text, text, numeric, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.ai_create_lead(uuid, text, text, text, text, text, numeric, numeric, jsonb) to service_role;

-- El asistente del portal pasó el caso a una persona (ticket creado por el cliente)
create or replace function public.ai_link_ticket(p_conversation uuid, p_ticket uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.ai_conversations c set ticket_id = p_ticket, status = 'derivada'
   where c.id = p_conversation and c.agent = 'soporte'
     and exists (select 1 from public.support_tickets t where t.id = p_ticket and t.client_id = c.client_id);
end $$;
revoke all on function public.ai_link_ticket(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ai_link_ticket(uuid, uuid) to service_role;
