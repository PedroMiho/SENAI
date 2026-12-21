-- Controle de Patrimônio: execute no SQL Editor do Supabase.

create table if not exists public.patrimonios (
  id              bigint generated always as identity primary key,
  patrimonio      text not null check (char_length(btrim(patrimonio))      between 1 and 150),
  nome            text not null check (char_length(btrim(nome))            between 1 and 150),
  codigo_ambiente text not null check (char_length(btrim(codigo_ambiente)) between 1 and 150),
  nome_ambiente   text not null check (char_length(btrim(nome_ambiente))   between 1 and 150),
  removido        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.patrimonios
  add column if not exists removido boolean not null default false;

create index if not exists idx_patrimonios_codigo_ambiente on public.patrimonios (codigo_ambiente);

-- Atualiza updated_at em toda edição
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_patrimonios_updated_at on public.patrimonios;
create trigger trg_patrimonios_updated_at
  before update on public.patrimonios
  for each row execute function public.set_updated_at();

-- O acesso público fica limitado a registros ativos; remoção é lógica.
alter table public.patrimonios enable row level security;
revoke all on table public.patrimonios from anon, authenticated;
grant select, insert, update on table public.patrimonios to anon, authenticated;

drop policy if exists patrimonios_leitura_publica on public.patrimonios;
drop policy if exists patrimonios_crud_publico on public.patrimonios;
drop policy if exists patrimonios_insercao_publica on public.patrimonios;
drop policy if exists patrimonios_atualizacao_publica on public.patrimonios;
create policy patrimonios_leitura_publica
  on public.patrimonios for select to anon, authenticated using (removido = false);
create policy patrimonios_insercao_publica
  on public.patrimonios for insert to anon, authenticated with check (removido = false);
create policy patrimonios_atualizacao_publica
  on public.patrimonios for update to anon, authenticated using (removido = false) with check (true);

do $$
declare
  seq_name text;
begin
  seq_name := pg_get_serial_sequence('public.patrimonios', 'id');
  if seq_name is not null then
    execute format('grant usage, select on sequence %s to anon, authenticated', seq_name);
  end if;
end
$$;

-- Ambientes distintos (código + nome)
create or replace function public.listar_ambientes()
returns table (codigo_ambiente text, nome_ambiente text)
language sql stable security invoker set search_path = public as $$
  select distinct p.codigo_ambiente, p.nome_ambiente
  from public.patrimonios p
  where p.removido = false
  order by p.codigo_ambiente, p.nome_ambiente;
$$;
revoke all on function public.listar_ambientes() from public, anon, authenticated;
grant execute on function public.listar_ambientes() to anon, authenticated, service_role;

