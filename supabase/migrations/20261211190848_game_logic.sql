-- Game logic that must be atomic and use the database clock.
-- Called only by the server (service_role); browsers cannot execute these.

-- "Play again" starts a new game with the same players, so a player's
-- reconnection token is unique per game rather than globally.
alter table public.players drop constraint players_token_hash_key;
create unique index players_game_token on public.players (game_id, token_hash);

-- Set when the host starts a rematch; players follow it automatically.
alter table public.games add column next_game_id uuid references public.games (id) on delete set null;

create or replace function public.bump_game_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.status, new.question_index, new.question_started_at, new.next_game_id)
     is distinct from (old.status, old.question_index, old.question_started_at, old.next_game_id) then
    new.version := old.version + 1;
  end if;
  return new;
end $$;

-- Seconds of network slack allowed after a question's timer ends.
create function public.answer_grace() returns interval
language sql immutable as $$ select interval '1.5 seconds' $$;

-- ---------------------------------------------------------------- reveal

-- Closes question p_qi and scores it. Safe to call repeatedly or concurrently:
-- only the call that flips the status does the scoring.
-- Points (same as the original app): 500–1000 depending on speed, plus a
-- 100-point bonus from the second correct answer in a row.
create function public.reveal_question(p_game uuid, p_qi int) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_q       jsonb;
  v_started timestamptz;
  v_correct int;
  v_ms      numeric;
begin
  update public.games set status = 'reveal'
   where id = p_game and status = 'question' and question_index = p_qi
   returning questions -> p_qi, question_started_at into v_q, v_started;
  if not found then
    return false;
  end if;

  v_correct := (v_q ->> 'c')::int;
  v_ms := (v_q ->> 't')::int * 1000;

  update public.answers a
     set correct = (a.choice = v_correct),
         points = case when a.choice = v_correct then
           round(1000 * (1 - least(1, greatest(0, extract(epoch from a.answered_at - v_started) * 1000) / v_ms) / 2))::int
           else 0 end
   where a.game_id = p_game and a.question_index = p_qi;

  update public.players p
     set streak      = case when x.correct then p.streak + 1 else 0 end,
         last_points = case when x.correct then x.points + case when p.streak >= 1 then 100 else 0 end else 0 end,
         score       = p.score
                     + case when x.correct then x.points + case when p.streak >= 1 then 100 else 0 end else 0 end
    from (select p2.id, coalesce(a.correct, false) as correct, coalesce(a.points, 0) as points
            from public.players p2
            left join public.answers a on a.player_id = p2.id and a.question_index = p_qi
           where p2.game_id = p_game) x
   where p.id = x.id;

  return true;
end $$;

-- Reveals the current question if its time is up, then returns the database
-- clock so clients can line up their countdowns with it.
create function public.sync_game(p_game uuid) returns timestamptz
language plpgsql set search_path = '' as $$
declare
  v_qi int;
begin
  select question_index into v_qi
    from public.games
   where id = p_game
     and status = 'question'
     and clock_timestamp() > question_started_at
         + make_interval(secs => (questions -> question_index ->> 't')::int) + public.answer_grace();
  if found then
    perform public.reveal_question(p_game, v_qi);
  end if;
  return clock_timestamp();
end $$;

-- ---------------------------------------------------------------- answers

-- Returns 'ok', 'closed' (not this question's turn), 'late', 'duplicate' or 'invalid'.
-- The last expected answer reveals the question straight away.
create function public.submit_answer(p_game uuid, p_player uuid, p_qi int, p_choice int) returns text
language plpgsql set search_path = '' as $$
declare
  v_status  text;
  v_qi      int;
  v_started timestamptz;
  v_q       jsonb;
  v_players int;
  v_answers int;
begin
  -- Row lock: answers queue behind a reveal in progress and then see 'closed'.
  select status, question_index, question_started_at, questions -> p_qi
    into v_status, v_qi, v_started, v_q
    from public.games where id = p_game
     for update;
  if not found or v_status <> 'question' or v_qi <> p_qi then
    return 'closed';
  end if;
  if not exists (select 1 from public.players where id = p_player and game_id = p_game)
     or p_choice < 0 or p_choice >= jsonb_array_length(v_q -> 'a') then
    return 'invalid';
  end if;
  if clock_timestamp() > v_started + make_interval(secs => (v_q ->> 't')::int) + public.answer_grace() then
    return 'late';
  end if;

  insert into public.answers (game_id, player_id, question_index, choice, answered_at)
  values (p_game, p_player, p_qi, p_choice, clock_timestamp())
  on conflict do nothing;
  if not found then
    return 'duplicate';
  end if;

  select count(*) into v_players from public.players where game_id = p_game;
  select count(*) into v_answers from public.answers where game_id = p_game and question_index = p_qi;
  if v_answers >= v_players then
    perform public.reveal_question(p_game, p_qi);
  end if;
  return 'ok';
end $$;

-- ---------------------------------------------------------------- host flow

-- Moves from the lobby, a reveal or the leaderboard to the next question, or
-- ends the game after the last one. p_from_qi makes double clicks harmless.
-- Returns the new status, or null if the game wasn't in the expected state.
create function public.advance_game(p_game uuid, p_from_qi int) returns text
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  update public.games g
     set question_index      = p_from_qi + 1,
         status              = case when p_from_qi + 1 >= jsonb_array_length(g.questions) then 'ended' else 'question' end,
         question_started_at = case when p_from_qi + 1 >= jsonb_array_length(g.questions) then g.question_started_at
                                    else clock_timestamp() end,
         ended_at            = case when p_from_qi + 1 >= jsonb_array_length(g.questions) then clock_timestamp() end
   where g.id = p_game
     and g.question_index = p_from_qi
     and g.status in ('lobby', 'reveal', 'board')
  returning g.status into v_status;
  return v_status;
end $$;

-- Starts a rematch of an ended game: same quiz snapshot, host and players,
-- fresh scores and a new PIN. Returns the new game's id, or null if the game
-- isn't ended or already has a rematch.
create function public.replay_game(p_game uuid, p_pin text) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_new uuid;
begin
  perform 1 from public.games where id = p_game and status = 'ended' and next_game_id is null for update;
  if not found then
    return null;
  end if;

  insert into public.games (quiz_id, pin, host_token_hash, locale, questions)
  select quiz_id, p_pin, host_token_hash, locale, questions from public.games where id = p_game
  returning id into v_new;

  insert into public.players (game_id, token_hash, name)
  select v_new, token_hash, name from public.players where game_id = p_game order by joined_at;

  update public.games set next_game_id = v_new where id = p_game;
  return v_new;
end $$;

revoke execute on function
  public.answer_grace(), public.reveal_question(uuid, int), public.sync_game(uuid),
  public.submit_answer(uuid, uuid, int, int), public.advance_game(uuid, int), public.replay_game(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.answer_grace(), public.reveal_question(uuid, int), public.sync_game(uuid),
  public.submit_answer(uuid, uuid, int, int), public.advance_game(uuid, int), public.replay_game(uuid, text)
  to service_role;
