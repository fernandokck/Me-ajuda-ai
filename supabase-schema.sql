-- ==============================================================================
-- 🤝 Me ajuda aí - Script de Correção e Configuração Completa do Supabase (SQL)
-- Execute este script completo no SQL Editor do seu projeto Supabase:
-- https://app.supabase.com/project/_/sql
-- ==============================================================================

-- 1. TABELA DE TRANSAÇÕES (transactions)
create table if not exists public.transactions (
  id text primary key,
  user_email text not null,
  tipo text not null,
  subcategoria text default '',
  data text not null,
  descricao text not null,
  valor numeric not null default 0,
  moeda text default 'BRL',
  recorrente_id text,
  user_id text,
  created_at timestamptz default now()
);

-- Remover restrições antigas que bloqueavam o salvamento
alter table if exists public.transactions drop constraint if exists transactions_user_id_fkey;
alter table if exists public.transactions alter column user_id drop not null;
alter table if exists public.transactions alter column id type text using id::text;
alter table if exists public.transactions add column if not exists user_email text;
alter table if exists public.transactions add column if not exists moeda text default 'BRL';
alter table if exists public.transactions add column if not exists subcategoria text default '';
alter table if exists public.transactions add column if not exists recorrente_id text;

-- 2. TABELA DE REGRAS RECORRENTES (recurring_rules)
create table if not exists public.recurring_rules (
  id text primary key,
  user_email text not null,
  tipo text not null,
  subcategoria text default '',
  descricao text not null,
  valor numeric not null default 0,
  moeda text default 'BRL',
  dia_vencimento integer not null default 1,
  criado_em text,
  user_id text,
  created_at timestamptz default now()
);

-- Remover restrições antigas em recurring_rules
alter table if exists public.recurring_rules drop constraint if exists recurring_rules_user_id_fkey;
alter table if exists public.recurring_rules alter column user_id drop not null;
alter table if exists public.recurring_rules alter column id type text using id::text;
alter table if exists public.recurring_rules add column if not exists user_email text;
alter table if exists public.recurring_rules add column if not exists moeda text default 'BRL';
alter table if exists public.recurring_rules add column if not exists subcategoria text default '';
alter table if exists public.recurring_rules alter column criado_em drop not null;

-- 3. TABELA DE CARTEIRA / ALOCAÇÃO DE PATRIMÔNIO (wallets)
create table if not exists public.wallets (
  id text primary key,
  user_email text not null,
  nome text not null,
  tipo text default 'conta',
  saldo numeric not null default 0,
  moeda text default 'BRL',
  obs text default '',
  data_inicio text,
  atualizado_em text,
  user_id text,
  created_at timestamptz default now()
);

-- Ajustes na tabela wallets
alter table if exists public.wallets alter column id type text using id::text;
alter table if exists public.wallets add column if not exists user_email text;
alter table if exists public.wallets add column if not exists moeda text default 'BRL';
alter table if exists public.wallets add column if not exists obs text default '';
alter table if exists public.wallets add column if not exists data_inicio text;
alter table if exists public.wallets add column if not exists atualizado_em text;
alter table if exists public.wallets add column if not exists user_id text;
alter table if exists public.wallets add column if not exists crypto_symbol text;
alter table if exists public.wallets add column if not exists crypto_qty numeric;
alter table if exists public.wallets add column if not exists auto_update_price boolean default true;

-- 4. TABELA DE PERFIS / GAMIFICAÇÃO / METAS (profiles)
create table if not exists public.profiles (
  user_email text primary key,
  id text,
  nome text,
  faixa text,
  sobra numeric default 0,
  dificuldade text,
  meta numeric default 0,
  sabe_para_onde text,
  sabe_investir text,
  badge jsonb,
  budgets jsonb default '{}'::jsonb,
  subscription_tier text default 'free',
  subscription_status text default 'none',
  subscription_id text,
  subscription_expires_at timestamptz,
  customer_id text,
  updated_at timestamptz default now()
);

-- Ajustes na tabela profiles
alter table if exists public.profiles add column if not exists user_email text;
alter table if exists public.profiles add column if not exists budgets jsonb default '{}'::jsonb;
alter table if exists public.profiles add column if not exists socials jsonb default '{}'::jsonb;
alter table if exists public.profiles alter column sobra type numeric;
alter table if exists public.profiles add column if not exists subscription_tier text default 'free';
alter table if exists public.profiles add column if not exists subscription_status text default 'none';
alter table if exists public.profiles add column if not exists subscription_id text;
alter table if exists public.profiles add column if not exists subscription_expires_at timestamptz;
alter table if exists public.profiles add column if not exists customer_id text;

-- 5. TABELA DE DÍVIDAS & PAGAMENTOS PENDENTES (debts)
create table if not exists public.debts (
  id text primary key,
  user_email text not null,
  nome text not null,
  categoria text default 'Dívidas & Empréstimos',
  valor_total numeric not null default 0,
  valor_parcela numeric not null default 0,
  total_parcelas integer not null default 1,
  parcelas_pagas integer not null default 0,
  dia_vencimento integer default 10,
  status text default 'ativa',
  moeda text default 'BRL',
  data_inicio text,
  observacoes text default '',
  historico jsonb default '[]'::jsonb,
  user_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Ajustes na tabela debts
alter table if exists public.debts alter column id type text using id::text;
alter table if exists public.debts add column if not exists user_email text;
alter table if exists public.debts add column if not exists categoria text default 'Dívidas & Empréstimos';
alter table if exists public.debts add column if not exists valor_total numeric default 0;
alter table if exists public.debts add column if not exists valor_parcela numeric default 0;
alter table if exists public.debts add column if not exists total_parcelas integer default 1;
alter table if exists public.debts add column if not exists parcelas_pagas integer default 0;
alter table if exists public.debts add column if not exists dia_vencimento integer default 10;
alter table if exists public.debts add column if not exists status text default 'ativa';
alter table if exists public.debts add column if not exists moeda text default 'BRL';
alter table if exists public.debts add column if not exists data_inicio text;
alter table if exists public.debts add column if not exists observacoes text default '';
alter table if exists public.debts add column if not exists historico jsonb default '[]'::jsonb;

-- 6. POLÍTICAS DE ACESSO (RLS): cada usuário só acessa os próprios dados
begin;

do $$
declare
  t text;
  p record;
begin
  foreach t in array array['transactions', 'recurring_rules', 'wallets', 'profiles', 'debts'] loop
    -- Pula tabelas que ainda não existem neste projeto
    if to_regclass('public.' || t) is null then
      raise notice 'Tabela % não existe, pulando', t;
      continue;
    end if;

    execute format('alter table public.%I enable row level security', t);

    -- Remove TODAS as políticas atuais: basta uma aberta para expor a tabela
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;

    -- Cada usuário logado só acessa linhas com o seu próprio e-mail verificado
    execute format(
      'create policy "Usuario acessa apenas os proprios dados" on public.%I
         for all to authenticated
         using (lower(user_email) = lower((select auth.jwt() ->> ''email'')))
         with check (lower(user_email) = lower((select auth.jwt() ->> ''email'')))', t);

    -- Visitantes sem login não acessam nada
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

commit;

-- Lista de tarefas do mês. O custo informado vira um lançamento em transactions (tx_id).
create table if not exists public.tasks (
  id text primary key,
  user_email text not null check (user_email = lower(user_email)),
  mes text not null check (mes ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  titulo text not null check (length(titulo) between 1 and 200),
  categoria text not null default 'Outros' check (length(categoria) < 100),
  feito boolean not null default false,
  custo numeric check (custo >= 0),
  tx_id text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists tasks_user_email_idx on public.tasks (user_email);
alter table public.tasks enable row level security;
revoke all on public.tasks from anon, authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
create policy "Usuario acessa apenas os proprios dados" on public.tasks for all to authenticated
  using (user_email = lower((select auth.jwt() ->> 'email')))
  with check (user_email = lower((select auth.jwt() ->> 'email')));
create trigger note_deleted after delete on public.tasks for each row execute function public.note_deleted_record();

-- Uso do app por dia (um registro por pessoa e dia, sem dados financeiros) e painel do administrador.
create table if not exists private.user_activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  dia date not null,
  agiu boolean not null default false,
  primary key (user_id, dia)
);
create index if not exists user_activity_dia_idx on private.user_activity (dia);
alter table private.user_activity enable row level security;
revoke all on private.user_activity from public, anon, authenticated;

-- A pessoa abriu o app hoje
create or replace function public.registrar_acesso() returns void
language sql security definer set search_path to '' as $$
  insert into private.user_activity (user_id, dia)
  select u.id, (now() at time zone 'America/Sao_Paulo')::date from auth.users u where u.id = (select auth.uid())
  on conflict do nothing;
$$;
revoke all on function public.registrar_acesso() from public, anon;
grant execute on function public.registrar_acesso() to authenticated;

-- A pessoa criou, mudou ou apagou algo. Lançamentos gerados sozinhos pelas contas recorrentes não contam.
create or replace function private.note_activity() returns trigger
language plpgsql security definer set search_path to '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if auth.uid() is null or (tg_table_name = 'transactions' and tg_op = 'INSERT' and r ->> 'recorrente_id' is not null) then
    return null;
  end if;
  insert into private.user_activity (user_id, dia, agiu)
  values (auth.uid(), (now() at time zone 'America/Sao_Paulo')::date, true)
  on conflict (user_id, dia) do update set agiu = true where not private.user_activity.agiu;
  return null;
exception when others then
  return null; -- a contagem nunca impede alguém de salvar
end $$;
revoke all on function private.note_activity() from public, anon, authenticated;

create trigger note_activity after insert or update or delete on public.transactions for each row execute function private.note_activity();
create trigger note_activity after insert or update or delete on public.recurring_rules for each row execute function private.note_activity();
create trigger note_activity after insert or update or delete on public.wallets for each row execute function private.note_activity();
create trigger note_activity after insert or update or delete on public.debts for each row execute function private.note_activity();
create trigger note_activity after insert or update or delete on public.tasks for each row execute function private.note_activity();
create trigger note_activity after update on public.profiles for each row
  when (new.budgets is distinct from old.budgets) execute function private.note_activity();

-- Números gerais para o administrador. Não devolve nome, e-mail nem valores de ninguém.
create or replace function public.painel_admin() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not exists (
    select 1 from auth.users u join public.user_access a on a.user_email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and a.is_admin
  ) then
    raise exception 'Acesso restrito ao administrador' using errcode = '42501';
  end if;
  return (
    with pessoas as (
      select id, lower(email) email, (created_at at time zone 'America/Sao_Paulo')::date dia from auth.users where email_confirmed_at is not null
    ), uso as (
      select a.user_id, a.dia, a.agiu from private.user_activity a join pessoas p on p.id = a.user_id
    )
    select jsonb_build_object(
      'hoje', hoje,
      'cadastros', jsonb_build_object(
        'total', (select count(*) from pessoas),
        'd7', (select count(*) from pessoas where dia > hoje - 7),
        'd30', (select count(*) from pessoas where dia > hoje - 30),
        'sem_confirmar', (select count(*) from auth.users where email_confirmed_at is null)),
      'abriram', (select jsonb_build_object(
        'hoje', count(distinct user_id) filter (where dia = hoje),
        'd7', count(distinct user_id) filter (where dia > hoje - 7),
        'd30', count(distinct user_id) filter (where dia > hoje - 30)) from uso),
      'agiram', (select jsonb_build_object(
        'hoje', count(distinct user_id) filter (where dia = hoje),
        'd7', count(distinct user_id) filter (where dia > hoje - 7),
        'd30', count(distinct user_id) filter (where dia > hoje - 30)) from uso where agiu),
      'dias', (select jsonb_agg(jsonb_build_object('dia', d::date,
          'abriram', (select count(*) from uso where uso.dia = d::date),
          'agiram', (select count(*) from uso where uso.dia = d::date and agiu)) order by d)
        from generate_series(hoje - 29, hoje, interval '1 day') d),
      'meses', (select jsonb_agg(jsonb_build_object('mes', to_char(m, 'YYYY-MM'),
          'novos', (select count(*) from pessoas where date_trunc('month', pessoas.dia) = m)) order by m)
        from generate_series(date_trunc('month', hoje::timestamp) - interval '5 months', date_trunc('month', hoje::timestamp), interval '1 month') m),
      'recursos', jsonb_build_object(
        'lancamentos', (select count(*) from pessoas p where exists (select 1 from public.transactions x where lower(x.user_email) = p.email)),
        'recorrentes', (select count(*) from pessoas p where exists (select 1 from public.recurring_rules x where lower(x.user_email) = p.email)),
        'carteira', (select count(*) from pessoas p where exists (select 1 from public.wallets x where lower(x.user_email) = p.email)),
        'metas', (select count(*) from pessoas p where exists (select 1 from public.profiles x where x.id = p.id and jsonb_typeof(x.budgets) = 'object' and x.budgets <> '{}'::jsonb)),
        'dividas', (select count(*) from pessoas p where exists (select 1 from public.debts x where lower(x.user_email) = p.email)),
        'tarefas', (select count(*) from pessoas p where exists (select 1 from public.tasks x where x.user_email = p.email)),
        'avisos', (select count(*) from pessoas p where exists (select 1 from public.push_subscriptions x where x.user_email = p.email)))
    )
  );
end $$;
revoke all on function public.painel_admin() from public, anon;
grant execute on function public.painel_admin() to authenticated;
