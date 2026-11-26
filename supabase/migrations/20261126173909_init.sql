create table public.games (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  status text not null default 'ACTIVE'
);

create table public.cards (
  id uuid primary key,
  game_id uuid not null references public.games (id) on delete cascade,
  name text not null check (char_length(name) <= 100),
  numbers jsonb not null check (jsonb_typeof(numbers) = 'array' and pg_column_size(numbers) <= 4096),
  created_at timestamptz not null default now()
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  index integer not null check (index > 0),
  rule text not null check (rule in ('ROW_OR_COLUMN', 'FULL_CARD')),
  status text not null check (status in ('ACTIVE', 'FINISHED')),
  created_at timestamptz not null default now(),
  unique (game_id, index),
  unique (id, game_id)
);

create table public.drawn_numbers (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  round_id uuid not null,
  number integer not null check (number between 1 and 99),
  position integer not null, -- ordem de sorteio
  created_at timestamptz not null default now(),
  unique (round_id, number),
  foreign key (round_id, game_id) references public.rounds (id, game_id) on delete cascade
);

create index on public.games (owner_id);
create index on public.games (expires_at);
create index on public.cards (game_id);
create index on public.drawn_numbers (game_id);
create index on public.drawn_numbers (round_id, game_id);

alter table public.games enable row level security;
alter table public.cards enable row level security;
alter table public.rounds enable row level security;
alter table public.drawn_numbers enable row level security;

create policy owner on public.games for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy owner on public.cards for all to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = (select auth.uid())));
create policy owner on public.rounds for all to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = (select auth.uid())));
create policy owner on public.drawn_numbers for all to authenticated
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = (select auth.uid())));

revoke all on public.games, public.cards, public.rounds, public.drawn_numbers from anon, authenticated;
-- Só o id é gravável em games: dono e expiração vêm sempre do servidor.
grant select, delete, insert (id) on public.games to authenticated;
grant select, insert, delete on public.cards, public.rounds, public.drawn_numbers to authenticated;

-- Substitui o conteúdo da partida pelo retrato local, numa transação só (idempotente). A RLS vale aqui dentro.
create function public.save_game(game jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  gid uuid := (game ->> 'id')::uuid;
  r jsonb;
  rid uuid;
begin
  insert into public.games (id) values (gid) on conflict (id) do nothing;
  delete from public.cards where game_id = gid;
  delete from public.rounds where game_id = gid; -- apaga drawn_numbers em cascata

  insert into public.cards (id, game_id, name, numbers)
  select (c ->> 'id')::uuid, gid, c ->> 'name', c -> 'numbers'
  from jsonb_array_elements(game -> 'cards') c;

  for r in select * from jsonb_array_elements(game -> 'rounds') loop
    insert into public.rounds (game_id, index, rule, status)
    values (
      gid, (r ->> 'index')::int, r ->> 'rule',
      case when (r ->> 'index')::int = jsonb_array_length(game -> 'rounds') then 'ACTIVE' else 'FINISHED' end
    )
    returning id into rid;

    insert into public.drawn_numbers (game_id, round_id, number, position)
    select gid, rid, n::int, p from jsonb_array_elements_text(r -> 'drawn') with ordinality as d (n, p);
  end loop;
end $$;

revoke execute on function public.save_game(jsonb) from public, anon;
grant execute on function public.save_game(jsonb) to authenticated;

-- Rota de saúde (GET /rest/v1/rpc/health): consulta o banco para o projeto não ser pausado por inatividade.
create function public.health() returns json
language sql stable security invoker set search_path = ''
as $$ select json_build_object('status', 'ok', 'time', now()) $$;

revoke execute on function public.health() from public;
grant execute on function public.health() to anon, authenticated;
