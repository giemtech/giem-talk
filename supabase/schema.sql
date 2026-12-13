-- =========================================================
-- Giem Talk - estrutura do banco (cole tudo no SQL Editor do Supabase e clique em RUN)
-- =========================================================

-- Perfis dos usuários
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  avatar_color text not null default '#F000D8',
  created_at timestamptz not null default now()
);

-- Personalização do perfil (estilo MSN)
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists avatar_url text;          -- foto enviada ou "dice:estilo:semente"
alter table public.profiles add column if not exists status text not null default 'online'; -- online | ausente | ocupado | invisivel
alter table public.profiles add column if not exists status_message text;      -- frase pessoal
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists name_color text;
alter table public.profiles add column if not exists banner_color text not null default '#35006F';

-- Cria o perfil automaticamente quando alguém se cadastra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, avatar_color)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    (array['#F000D8','#7C3AED','#22C55E','#F59E0B','#3B82F6','#EF4444','#14B8A6'])[1 + floor(random()*7)::int]
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Servidores
create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_at timestamptz not null default now()
);

create table if not exists public.server_members (
  server_id uuid references public.servers(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

-- Canais (texto ou voz)
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null,
  type text not null check (type in ('text','voice')),
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- Conversas privadas
create table if not exists public.dms (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists dms_pair on public.dms (least(user_a,user_b), greatest(user_a,user_b));

-- Mensagens (de canal ou privadas)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.channels(id) on delete cascade,
  dm_id uuid references public.dms(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text,
  attachment_url text,
  attachment_type text,
  attachment_name text,
  created_at timestamptz not null default now(),
  check ((channel_id is not null) <> (dm_id is not null))
);
create index if not exists messages_channel on public.messages (channel_id, created_at);
create index if not exists messages_dm on public.messages (dm_id, created_at);

alter table public.servers add column if not exists icon_url text;

-- Figurinhas próprias de cada usuário
create table if not exists public.user_stickers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now()
);

-- ---------- Funções auxiliares ----------
create or replace function public.is_member(sid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from server_members where server_id = sid and user_id = auth.uid());
$$;

create or replace function public.can_see_channel(cid uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from channels c join server_members m on m.server_id = c.server_id
    where c.id = cid and m.user_id = auth.uid());
$$;

create or replace function public.in_dm(did uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from dms where id = did and auth.uid() in (user_a, user_b));
$$;

-- Criar servidor (já com canais padrão)
create or replace function public.create_server(server_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  insert into servers (name, owner_id) values (server_name, auth.uid()) returning id into sid;
  insert into server_members (server_id, user_id, role) values (sid, auth.uid(), 'owner');
  insert into channels (server_id, name, type, position) values
    (sid, 'geral', 'text', 0), (sid, 'fotos', 'text', 1),
    (sid, 'Sala de voz', 'voice', 0), (sid, 'Jogando', 'voice', 1);
  return sid;
end $$;

-- Entrar num servidor pelo código de convite
create or replace function public.join_server(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  select id into sid from servers where invite_code = lower(trim(code));
  if sid is null then raise exception 'Convite inválido'; end if;
  insert into server_members (server_id, user_id) values (sid, auth.uid()) on conflict do nothing;
  return sid;
end $$;

-- Criar canal (só o dono)
create or replace function public.create_channel(sid uuid, channel_name text, channel_type text)
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if not exists (select 1 from servers where id = sid and owner_id = auth.uid()) then
    raise exception 'Só o dono do servidor pode criar canais';
  end if;
  insert into channels (server_id, name, type, position)
  values (sid, channel_name, channel_type, (select coalesce(max(position),0)+1 from channels where server_id = sid))
  returning id into cid;
  return cid;
end $$;

-- Apagar canal (só o dono)
create or replace function public.delete_channel(cid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from channels c using servers s
  where c.id = cid and s.id = c.server_id and s.owner_id = auth.uid();
end $$;

-- Novo código de convite (só o dono)
create or replace function public.reset_invite(sid uuid)
returns text language plpgsql security definer set search_path = public as $$
declare code text := substr(md5(random()::text), 1, 8);
begin
  update servers set invite_code = code where id = sid and owner_id = auth.uid();
  return code;
end $$;

-- Abrir conversa privada com alguém
create or replace function public.open_dm(other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare did uuid;
begin
  if other = auth.uid() then raise exception 'Não dá para conversar consigo mesmo'; end if;
  select id into did from dms where least(user_a,user_b) = least(auth.uid(), other)
    and greatest(user_a,user_b) = greatest(auth.uid(), other);
  if did is null then
    insert into dms (user_a, user_b) values (auth.uid(), other) returning id into did;
  end if;
  return did;
end $$;

-- ---------- Segurança (RLS) ----------
alter table public.profiles enable row level security;
alter table public.servers enable row level security;
alter table public.server_members enable row level security;
alter table public.channels enable row level security;
alter table public.dms enable row level security;
alter table public.messages enable row level security;

drop policy if exists "perfis visiveis" on public.profiles;
create policy "perfis visiveis" on public.profiles for select to authenticated using (true);
drop policy if exists "editar meu perfil" on public.profiles;
create policy "editar meu perfil" on public.profiles for update to authenticated using (id = auth.uid());

drop policy if exists "ver meus servidores" on public.servers;
create policy "ver meus servidores" on public.servers for select to authenticated using (is_member(id));
drop policy if exists "dono edita servidor" on public.servers;
create policy "dono edita servidor" on public.servers for update to authenticated using (owner_id = auth.uid());
drop policy if exists "dono apaga servidor" on public.servers;
create policy "dono apaga servidor" on public.servers for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "ver membros" on public.server_members;
create policy "ver membros" on public.server_members for select to authenticated using (is_member(server_id));
drop policy if exists "sair do servidor" on public.server_members;
create policy "sair do servidor" on public.server_members for delete to authenticated using (user_id = auth.uid());

drop policy if exists "ver canais" on public.channels;
create policy "ver canais" on public.channels for select to authenticated using (is_member(server_id));

drop policy if exists "ver minhas dms" on public.dms;
create policy "ver minhas dms" on public.dms for select to authenticated using (auth.uid() in (user_a, user_b));

drop policy if exists "ler mensagens" on public.messages;
create policy "ler mensagens" on public.messages for select to authenticated
  using ((channel_id is not null and can_see_channel(channel_id)) or (dm_id is not null and in_dm(dm_id)));
drop policy if exists "enviar mensagens" on public.messages;
create policy "enviar mensagens" on public.messages for insert to authenticated
  with check (author_id = auth.uid() and
    ((channel_id is not null and can_see_channel(channel_id)) or (dm_id is not null and in_dm(dm_id))));
drop policy if exists "apagar minhas mensagens" on public.messages;
create policy "apagar minhas mensagens" on public.messages for delete to authenticated using (author_id = auth.uid());

alter table public.user_stickers enable row level security;
drop policy if exists "minhas figurinhas" on public.user_stickers;
create policy "minhas figurinhas" on public.user_stickers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Tempo real ----------
do $$ begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.channels;
exception when duplicate_object then null; end $$;

-- ---------- Armazenamento de imagens e arquivos ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', true, 10485760)
on conflict (id) do nothing;

drop policy if exists "enviar anexos" on storage.objects;
create policy "enviar anexos" on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ver anexos" on storage.objects;
create policy "ver anexos" on storage.objects for select using (bucket_id = 'anexos');

-- v0.8.4: visual Premium do perfil
alter table public.profiles add column if not exists avatar_frame text;
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles add column if not exists name_effect text;
grant update (avatar_frame, banner_url, name_effect) on public.profiles to authenticated;

-- v0.8.6: mais visual Premium
alter table public.profiles add column if not exists profile_badge text;
alter table public.profiles add column if not exists card_theme text;
grant update (profile_badge, card_theme) on public.profiles to authenticated;
update storage.buckets set file_size_limit = 26214400 where id = 'anexos';
create extension if not exists http with schema extensions; -- usado para publicar versões

-- v0.9.1: emoticons, grupos de amigos, fixar, tópicos
-- (ver migrações emotes_groups_unread_moves, premium_check_emotes_groups e pins_and_threads no Supabase)

-- v0.9.9: mural "Procurando time" (tabelas lfg_posts e lfg_joins; ver migrações lfg_board, lfg_voice_channel e lfg_voice_channel_check)

-- v1.0.2: mix 5x5 (tabelas mixes, mix_queue, mix_stats e funções mix_*; ver migração mix_5x5)
