-- Quiz entre amis: core schema.
--
-- Security model
--   * Browsers never talk to these tables. RLS is on with no policies, and table
--     grants are revoked from anon/authenticated, so only the server (secret key)
--     can read or write. The server decides what each viewer may see, which is how
--     correct answers stay hidden from players until the reveal.
--   * Secrets (quiz edit links, host and player reconnection tokens) are stored as
--     SHA-256 hashes only.
--   * Live updates are "pokes": tiny public broadcasts carrying a version number.
--     Clients react by fetching their own view from the server, so a forged poke
--     can at worst cause an extra fetch.

-- ---------------------------------------------------------------- quizzes

create table public.quizzes (
  id              uuid primary key default gen_random_uuid(),
  edit_token_hash text not null unique,
  title           text not null default '' check (char_length(title) <= 120),
  locale          text not null default 'fr' check (locale in ('fr', 'en')),
  -- [{ q: text, a: text[2..4], c: int, t: seconds, img?: storage path }]
  -- Shape is validated by the app; the database only guarantees it's an array.
  questions       jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------- games

create table public.games (
  id                  uuid primary key default gen_random_uuid(),
  quiz_id             uuid references public.quizzes (id) on delete set null,
  pin                 text not null check (pin ~ '^[0-9]{6}$'),
  host_token_hash     text not null,
  locale              text not null default 'fr' check (locale in ('fr', 'en')),
  -- Frozen copy of the quiz's questions, so edits during a game change nothing.
  questions           jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) > 0),
  status              text not null default 'lobby'
                      check (status in ('lobby', 'question', 'reveal', 'board', 'ended', 'abandoned')),
  question_index      int not null default -1,
  -- Server clock only: answer speed is measured against this.
  question_started_at timestamptz,
  -- Bumped automatically on every state change; clients refetch when it moves.
  version             int not null default 0,
  created_at          timestamptz not null default now(),
  ended_at            timestamptz
);

-- A PIN is unique among games that are still running.
create unique index games_live_pin on public.games (pin) where status not in ('ended', 'abandoned');
create index games_quiz_history on public.games (quiz_id, ended_at desc) where status = 'ended';

-- ---------------------------------------------------------------- players

create table public.players (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references public.games (id) on delete cascade,
  token_hash  text not null unique,
  name        text not null check (char_length(name) between 1 and 16),
  score       int not null default 0,
  streak      int not null default 0,
  last_points int not null default 0,
  joined_at   timestamptz not null default now()
);

create index players_game on public.players (game_id);

-- ---------------------------------------------------------------- answers

create table public.answers (
  game_id        uuid not null references public.games (id) on delete cascade,
  player_id      uuid not null references public.players (id) on delete cascade,
  question_index int not null,
  choice         smallint not null check (choice between 0 and 3),
  answered_at    timestamptz not null default now(),
  -- Filled in when the question is revealed.
  correct        boolean,
  points         int,
  primary key (player_id, question_index)
);

create index answers_game_question on public.answers (game_id, question_index);

-- ---------------------------------------------------------------- lock down

alter table public.quizzes enable row level security;
alter table public.games   enable row level security;
alter table public.players enable row level security;
alter table public.answers enable row level security;

revoke all on public.quizzes, public.games, public.players, public.answers from anon, authenticated;

-- ---------------------------------------------------------------- triggers

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger quizzes_touch before update on public.quizzes
  for each row execute function public.touch_updated_at();

create function public.bump_game_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.status, new.question_index, new.question_started_at)
     is distinct from (old.status, old.question_index, old.question_started_at) then
    new.version := old.version + 1;
  end if;
  return new;
end $$;

create trigger games_bump_version before update on public.games
  for each row execute function public.bump_game_version();

-- Everyone in the game (host and players) listens on `game:<id>`.
create function public.poke_game() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.version is distinct from old.version then
    perform realtime.send(jsonb_build_object('v', new.version), 'poke', 'game:' || new.id, false);
  end if;
  return null;
end $$;

create trigger games_poke after update on public.games
  for each row execute function public.poke_game();

-- Only the host screen cares about joins and incoming answers: `game:<id>:host`.
create function public.poke_host() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'poke', 'game:' || new.game_id || ':host', false);
  return null;
end $$;

create trigger players_poke_host after insert or update of name on public.players
  for each row execute function public.poke_host();

create trigger answers_poke_host after insert on public.answers
  for each row execute function public.poke_host();

revoke execute on function public.touch_updated_at(), public.bump_game_version(),
  public.poke_game(), public.poke_host() from public, anon, authenticated;

-- ---------------------------------------------------------------- images

-- Question images: readable by anyone who has the URL (they're shown on the host
-- screen), written only by the server. Paths are `<quiz id>/<random>.jpg`.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quiz-images', 'quiz-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
