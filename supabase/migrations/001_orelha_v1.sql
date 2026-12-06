-- Orelha v1 — schema
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  meta_anual_livros int,
  meta_diaria_min int,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create table public.livros (
  id uuid primary key default gen_random_uuid(),
  google_id text unique,
  isbn text,
  titulo text not null,
  autores text,
  capa_url text,
  paginas_padrao int,
  criado_por uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index livros_isbn_idx on public.livros(isbn);
create index livros_criado_por_idx on public.livros(criado_por);

create table public.leituras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  livro_id uuid not null references public.livros(id) on delete restrict,
  status text not null default 'lendo' check (status in ('quero_ler','lendo','lido','pausado','removido')),
  formato text not null default 'fisico' check (formato in ('fisico','ebook')),
  paginas_total int not null check (paginas_total > 0),
  pagina_atual int not null default 0 check (pagina_atual >= 0),
  nota int check (nota between 1 and 5),
  iniciado_em timestamptz,
  concluido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leituras_user_idx on public.leituras(user_id, status);
create index leituras_livro_idx on public.leituras(livro_id);

create table public.sessoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  leitura_id uuid not null references public.leituras(id) on delete cascade,
  inicio timestamptz not null default now(),
  fim timestamptz,
  pausado_em timestamptz,
  pausa_total_seg int not null default 0,
  duracao_seg int,
  pagina_inicial int,
  pagina_final int,
  tipo text not null default 'cronometrada' check (tipo in ('cronometrada','estimada','manual')),
  encerrada_auto boolean not null default false,
  created_at timestamptz not null default now()
);
create index sessoes_user_inicio_idx on public.sessoes(user_id, inicio desc);
create index sessoes_leitura_idx on public.sessoes(leitura_id);
create unique index sessoes_uma_ativa on public.sessoes(user_id) where fim is null;

create table public.anotacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  leitura_id uuid not null references public.leituras(id) on delete cascade,
  pagina int,
  texto text,
  foto_path text,
  created_at timestamptz not null default now()
);
create index anotacoes_leitura_idx on public.anotacoes(leitura_id);
create index anotacoes_user_idx on public.anotacoes(user_id);

alter table public.profiles enable row level security;
alter table public.livros enable row level security;
alter table public.leituras enable row level security;
alter table public.sessoes enable row level security;
alter table public.anotacoes enable row level security;

create policy "perfil_ver_proprio" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "perfil_editar_proprio" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "livros_ler" on public.livros for select to authenticated using (true);
create policy "livros_adicionar" on public.livros for insert to authenticated with check (criado_por = (select auth.uid()));
create policy "livros_editar_proprios" on public.livros for update to authenticated using (criado_por = (select auth.uid())) with check (criado_por = (select auth.uid()));

create policy "leituras_dono" on public.leituras for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "sessoes_dono" on public.sessoes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "anotacoes_dono" on public.anotacoes for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger leituras_touch before update on public.leituras for each row execute function public.touch_updated_at();

create or replace function public.excluir_minha_conta()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'não autenticado'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anotacoes', 'anotacoes', false, 2097152, array['image/jpeg','image/png','image/webp']);

create policy "fotos_ver_proprias" on storage.objects for select to authenticated
  using (bucket_id = 'anotacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos_enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'anotacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fotos_apagar_proprias" on storage.objects for delete to authenticated
  using (bucket_id = 'anotacoes' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- perfis para contas criadas antes desta migração
insert into public.profiles (id, nome)
select id, coalesce(raw_user_meta_data->>'nome', split_part(email,'@',1)) from auth.users
on conflict (id) do nothing;
