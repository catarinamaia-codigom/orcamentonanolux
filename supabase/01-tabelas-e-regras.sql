-- HUB SOMMAR — Etapa 1 da migração para o Supabase
-- Cria as tabelas de clientes e CRM e as regras de acesso (quem vê o quê).
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem estragar nada: só cria o que ainda não existe e refaz as regras.
--
-- Cada tabela guarda o mesmo json da aba da planilha na coluna "dados".
-- As colunas de busca (dono, cliente, dia…) são tiradas do json automaticamente.
-- Nesta etapa o site e a extensão só LEEM; quem grava é o Apps Script, com a chave secreta,
-- que passa por cima das regras. As regras de gravação entram na etapa 3.

-- ---------- tabelas ----------

create table if not exists public.usuarios (
  id          text primary key,                       -- id do usuário no HUB
  auth_id     uuid unique references auth.users(id) on delete set null, -- login do Supabase ligado a ele
  dados       jsonb not null,                         -- sem PIN: o Apps Script tira antes de copiar
  nome        text generated always as (dados->>'nome') stored,
  papel       text generated always as (dados->>'papel') stored,
  ativo       boolean generated always as (coalesce((dados->>'ativo')::boolean, false)) stored,
  copiado_em  timestamptz not null default now()
);

create table if not exists public.clientes (
  id           text primary key,
  dados        jsonb not null,
  vendedor_id  text generated always as (dados->>'vendedorId') stored,
  telefone     text generated always as (dados->>'telefone') stored,
  excluido     boolean generated always as (coalesce((dados->>'excluido')::boolean, false)) stored,
  copiado_em   timestamptz not null default now()
);
create index if not exists clientes_vendedor on public.clientes (vendedor_id);
create index if not exists clientes_telefone on public.clientes (telefone);

create table if not exists public.negocios (
  id              text primary key,
  dados           jsonb not null,
  cliente_id      text generated always as (dados->>'clienteId') stored,
  responsavel_id  text generated always as (dados->>'responsavelId') stored,
  fase            text generated always as (dados->>'fase') stored,
  atualizado_em   text generated always as (dados->>'atualizadoEm') stored,
  copiado_em      timestamptz not null default now()
);
create index if not exists negocios_cliente on public.negocios (cliente_id);
create index if not exists negocios_responsavel on public.negocios (responsavel_id);

-- Só o vínculo orçamento → cliente → vendedor, usado para decidir quem vê o cliente.
-- Os orçamentos completos mudam de lugar na etapa 4.
create table if not exists public.orcamentos_cliente (
  id           text primary key,
  cliente_id   text,
  vendedor_id  text,
  excluido     boolean not null default false,
  copiado_em   timestamptz not null default now()
);
create index if not exists orc_cli on public.orcamentos_cliente (cliente_id, vendedor_id);

create table if not exists public.crm_eventos (
  id          text primary key,
  dados       jsonb not null,
  cliente_id  text generated always as (dados->>'clienteId') stored,
  negocio_id  text generated always as (dados->>'negocioId') stored,
  por_id      text generated always as (dados->>'porId') stored,
  em          text generated always as (dados->>'em') stored,
  copiado_em  timestamptz not null default now()
);
create index if not exists eventos_cliente on public.crm_eventos (cliente_id, em);

create table if not exists public.toques (
  id          text primary key,
  dados       jsonb not null,
  dia         text generated always as (dados->>'dia') stored,
  usuario_id  text generated always as (dados->>'usuarioId') stored,
  cliente_id  text generated always as (dados->>'clienteId') stored,
  copiado_em  timestamptz not null default now()
);
create index if not exists toques_usuario_dia on public.toques (usuario_id, dia);
create index if not exists toques_cliente on public.toques (cliente_id);

create table if not exists public.atividades (
  id              text primary key,
  dados           jsonb not null,
  responsavel_id  text generated always as (dados->>'responsavelId') stored,
  solicitante_id  text generated always as (dados->>'solicitanteId') stored,
  prazo           text generated always as (dados->>'prazo') stored,
  copiado_em      timestamptz not null default now()
);
create index if not exists atividades_resp on public.atividades (responsavel_id, prazo);

create table if not exists public.condominios (
  id          text primary key,
  dados       jsonb not null,
  nome        text generated always as (dados->>'nome') stored,
  copiado_em  timestamptz not null default now()
);

-- ---------- quem sou eu (funções usadas pelas regras) ----------

create or replace function public.hub_eu() returns text
language sql stable security definer set search_path = public as $$
  select id from public.usuarios where auth_id = auth.uid() and ativo limit 1
$$;

create or replace function public.hub_diretor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.usuarios where auth_id = auth.uid() and ativo and papel = 'diretor')
$$;

-- Mesma regra do Apps Script (nxCrmVe): Diretoria vê tudo; vendedor vê o cliente se é dele,
-- se é responsável ou seguidor de um negócio do cliente, ou se fez orçamento para ele.
create or replace function public.hub_ve_cliente(cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.hub_diretor()
      or exists (select 1 from public.clientes c where c.id = cid and c.vendedor_id = public.hub_eu())
      or exists (select 1 from public.negocios n where n.cliente_id = cid
                   and (n.responsavel_id = public.hub_eu()
                        or coalesce(n.dados->'seguidores', '[]'::jsonb) ? public.hub_eu()))
      or exists (select 1 from public.orcamentos_cliente o where o.cliente_id = cid and not o.excluido
                   and o.vendedor_id = public.hub_eu())
$$;

revoke all on function public.hub_eu(), public.hub_diretor(), public.hub_ve_cliente(text) from public, anon;
grant execute on function public.hub_eu(), public.hub_diretor(), public.hub_ve_cliente(text) to authenticated;

-- ---------- regras de acesso (leitura) ----------

alter table public.usuarios           enable row level security;
alter table public.clientes           enable row level security;
alter table public.negocios           enable row level security;
alter table public.orcamentos_cliente enable row level security;
alter table public.crm_eventos        enable row level security;
alter table public.toques             enable row level security;
alter table public.atividades         enable row level security;
alter table public.condominios        enable row level security;

-- Quem não fez login (anon) não vê nada.
revoke all on public.usuarios, public.clientes, public.negocios, public.orcamentos_cliente,
  public.crm_eventos, public.toques, public.atividades, public.condominios from anon;
revoke insert, update, delete, truncate on public.usuarios, public.clientes, public.negocios,
  public.orcamentos_cliente, public.crm_eventos, public.toques, public.atividades, public.condominios
  from authenticated;
grant select on public.usuarios, public.clientes, public.negocios, public.orcamentos_cliente,
  public.crm_eventos, public.toques, public.atividades, public.condominios to authenticated;

drop policy if exists ler on public.usuarios;
create policy ler on public.usuarios for select to authenticated
  using (public.hub_eu() is not null);           -- lista de colegas para quem é da equipe

drop policy if exists ler on public.clientes;
create policy ler on public.clientes for select to authenticated
  using (not excluido and public.hub_ve_cliente(id));

drop policy if exists ler on public.negocios;
create policy ler on public.negocios for select to authenticated
  using (public.hub_ve_cliente(cliente_id));

drop policy if exists ler on public.orcamentos_cliente;
create policy ler on public.orcamentos_cliente for select to authenticated
  using (public.hub_diretor() or vendedor_id = public.hub_eu());

drop policy if exists ler on public.crm_eventos;
create policy ler on public.crm_eventos for select to authenticated
  using (public.hub_ve_cliente(cliente_id) or por_id = public.hub_eu());

drop policy if exists ler on public.toques;
create policy ler on public.toques for select to authenticated
  using (public.hub_diretor() or usuario_id = public.hub_eu());

drop policy if exists ler on public.atividades;
create policy ler on public.atividades for select to authenticated
  using (public.hub_diretor() or responsavel_id = public.hub_eu() or solicitante_id = public.hub_eu()
         or coalesce(dados->'mencionados', '[]'::jsonb) ? public.hub_eu());

drop policy if exists ler on public.condominios;
create policy ler on public.condominios for select to authenticated
  using (public.hub_eu() is not null);           -- condomínios são da equipe toda
