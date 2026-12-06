-- Amigos e cartas

-- código de amigo (6 caracteres, sem letras/números ambíguos)
create or replace function public.gerar_codigo() returns text language plpgsql as $$
declare
  alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where codigo = c);
  end loop;
  return c;
end $$;

alter table public.profiles add column codigo text unique;
update public.profiles set codigo = public.gerar_codigo() where codigo is null;
alter table public.profiles alter column codigo set default public.gerar_codigo();
alter table public.profiles alter column codigo set not null;

create table public.amizades (
  id uuid primary key default gen_random_uuid(),
  solicitante uuid not null references auth.users(id) on delete cascade,
  destinatario uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente','aceita')),
  created_at timestamptz not null default now(),
  check (solicitante <> destinatario)
);
create unique index amizades_par on public.amizades (least(solicitante, destinatario), greatest(solicitante, destinatario));
create index amizades_dest_idx on public.amizades(destinatario);

create table public.cartas (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references auth.users(id) on delete cascade default auth.uid(),
  para uuid not null references auth.users(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 5000),
  created_at timestamptz not null default now(),
  lida_em timestamptz
);
create index cartas_para_idx on public.cartas(para, created_at desc);
create index cartas_de_idx on public.cartas(de, created_at desc);

-- auxiliares (security definer evita recursão nas regras)
create or replace function public.sao_amigos(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from amizades where status = 'aceita'
    and ((solicitante = a and destinatario = b) or (solicitante = b and destinatario = a)))
$$;
create or replace function public.tem_vinculo(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from amizades
    where (solicitante = a and destinatario = b) or (solicitante = b and destinatario = a))
$$;
revoke execute on function public.sao_amigos(uuid, uuid), public.tem_vinculo(uuid, uuid), public.gerar_codigo() from public, anon;
grant execute on function public.sao_amigos(uuid, uuid), public.tem_vinculo(uuid, uuid) to authenticated;

-- perfis: vejo o meu e o de quem tem vínculo comigo (amigo ou pedido)
drop policy "perfil_ver_proprio" on public.profiles;
create policy "perfil_ver" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.tem_vinculo((select auth.uid()), id));

alter table public.amizades enable row level security;
alter table public.cartas enable row level security;

create policy "amizades_ver" on public.amizades for select to authenticated
  using ((select auth.uid()) in (solicitante, destinatario));
create policy "amizades_desfazer" on public.amizades for delete to authenticated
  using ((select auth.uid()) in (solicitante, destinatario));
create policy "amizades_aceitar" on public.amizades for update to authenticated
  using (destinatario = (select auth.uid())) with check (destinatario = (select auth.uid()) and status = 'aceita');

create policy "cartas_ver" on public.cartas for select to authenticated
  using ((select auth.uid()) in (de, para));
create policy "cartas_enviar" on public.cartas for insert to authenticated
  with check (de = (select auth.uid()) and public.sao_amigos(de, para));
create policy "cartas_marcar_lida" on public.cartas for update to authenticated
  using (para = (select auth.uid())) with check (para = (select auth.uid()));
revoke update on public.cartas from authenticated;
grant update (lida_em) on public.cartas to authenticated;

-- pedir amizade pelo código (se a outra pessoa já tinha pedido, vira amizade)
create or replace function public.pedir_amizade(p_codigo text) returns json
language plpgsql security definer set search_path = public as $$
declare
  eu uuid := auth.uid();
  outro public.profiles;
  existente public.amizades;
begin
  if eu is null then raise exception 'não autenticado'; end if;
  select * into outro from profiles where codigo = upper(trim(p_codigo));
  if outro.id is null then raise exception 'Nenhuma pessoa com esse código.'; end if;
  if outro.id = eu then raise exception 'Esse é o seu próprio código.'; end if;
  select * into existente from amizades
    where (solicitante = eu and destinatario = outro.id) or (solicitante = outro.id and destinatario = eu);
  if existente.id is not null then
    if existente.status = 'aceita' then return json_build_object('nome', outro.nome, 'resultado', 'ja_amigos'); end if;
    if existente.destinatario = eu then
      update amizades set status = 'aceita' where id = existente.id;
      return json_build_object('nome', outro.nome, 'resultado', 'aceita');
    end if;
    return json_build_object('nome', outro.nome, 'resultado', 'ja_pedido');
  end if;
  insert into amizades (solicitante, destinatario) values (eu, outro.id);
  return json_build_object('nome', outro.nome, 'resultado', 'pedido');
end $$;
revoke execute on function public.pedir_amizade(text) from public, anon;
grant execute on function public.pedir_amizade(text) to authenticated;

-- perfil de leitura de um amigo (resumo, só para amigos)
create or replace function public.perfil_amigo(p_id uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  eu uuid := auth.uid();
  ano_ini timestamptz := date_trunc('year', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  r json;
begin
  if eu is null or not (p_id = eu or sao_amigos(eu, p_id)) then raise exception 'Perfil indisponível.'; end if;
  select json_build_object(
    'nome', p.nome,
    'livros_ano', (select count(*) from leituras where user_id = p_id and status = 'lido' and concluido_em >= ano_ini),
    'segundos_ano', (select coalesce(sum(duracao_seg), 0) from sessoes where user_id = p_id and fim is not null and inicio >= ano_ini),
    'livros_total', (select count(*) from leituras where user_id = p_id and status = 'lido'),
    'lendo', coalesce((select json_agg(x order by x.updated_at desc) from (
        select l.updated_at, b.titulo, b.autores, coalesce(l.capa_url, b.capa_url) as capa_url, l.pagina_atual, l.paginas_total
        from leituras l join livros b on b.id = l.livro_id where l.user_id = p_id and l.status = 'lendo') x), '[]'::json),
    'lidos', coalesce((select json_agg(x order by x.concluido_em desc) from (
        select l.concluido_em, b.titulo, b.autores, coalesce(l.capa_url, b.capa_url) as capa_url, l.nota
        from leituras l join livros b on b.id = l.livro_id where l.user_id = p_id and l.status = 'lido'
        order by l.concluido_em desc nulls last limit 30) x), '[]'::json),
    'quero_ler', coalesce((select json_agg(x) from (
        select b.titulo, b.autores, coalesce(l.capa_url, b.capa_url) as capa_url
        from leituras l join livros b on b.id = l.livro_id where l.user_id = p_id and l.status = 'quero_ler'
        order by l.created_at desc limit 20) x), '[]'::json)
  ) into r from profiles p where p.id = p_id;
  return r;
end $$;
revoke execute on function public.perfil_amigo(uuid) from public, anon;
grant execute on function public.perfil_amigo(uuid) to authenticated;
