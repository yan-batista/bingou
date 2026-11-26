-- Expiração de 24 h: Supabase Cron -> Edge Function `cleanup` -> delete_expired_games.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Segredo interno entre o Cron e a Edge Function: gerado aqui, nunca sai do banco/servidor.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'cleanup_secret');

-- Um único delete: a cascata leva cartelas, rodadas e números na mesma transação (reexecutar é seguro).
create function public.delete_expired_games(secret text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  if secret is distinct from (select decrypted_secret from vault.decrypted_secrets where name = 'cleanup_secret') then
    raise exception 'não autorizado' using errcode = '42501';
  end if;
  delete from public.games where expires_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on function public.delete_expired_games(text) from public, anon, authenticated;
grant execute on function public.delete_expired_games(text) to service_role;

select cron.schedule('cleanup-expired-games', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://wdijzzlhppkewleiofrq.supabase.co/functions/v1/cleanup',
    headers := jsonb_build_object('x-cleanup-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cleanup_secret')),
    body := '{}'::jsonb
  )
$$);

-- save_game passa a devolver expires_at. Com `expiresAt` no retrato (partida que o servidor já conheceu),
-- ela não é recriada depois de excluída: devolve null.
drop function public.save_game(jsonb);

create function public.save_game(game jsonb) returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare
  gid uuid := (game ->> 'id')::uuid;
  expires timestamptz;
  r jsonb;
  rid uuid;
begin
  if not game ? 'expiresAt' then
    insert into public.games (id) values (gid) on conflict (id) do nothing;
  end if;
  select g.expires_at into expires from public.games g where g.id = gid;
  if not found then
    return null;
  end if;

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
  return expires;
end $$;

revoke execute on function public.save_game(jsonb) from public, anon;
grant execute on function public.save_game(jsonb) to authenticated;
