-- Claudio schema. Only the server (service-role key) reads or writes:
-- RLS is on for every table, with no policies.

create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  token text not null unique,
  pace int not null default 1 check (pace in (1, 2))
);

create table words (
  rank int primary key,
  lemma text not null unique,
  pos text not null,
  gloss text not null,
  example text,
  advanced boolean not null default false
);

create table lessons (
  number int primary key,
  layer text not null,
  place text,
  word_ranks int[] not null,
  frame text,
  drills jsonb not null default '[]',
  dialogue text not null,
  mission text,
  status text not null check (status in ('ready', 'flagged', 'skipped')),
  updated_at timestamptz not null default now()
);

create table lesson_flags (
  id bigserial primary key,
  lesson_number int not null,
  user_id uuid references users on delete set null,
  note text not null,
  created_at timestamptz not null default now()
);

create table progress (
  user_id uuid primary key references users on delete cascade,
  position int not null default 1,
  streak int not null default 0,
  last_session_date date,
  started_date date,
  last_lessons int[] not null default '{}'
);

create table cards (
  user_id uuid not null references users on delete cascade,
  word_rank int not null,
  fsrs jsonb not null,
  learned boolean not null default false,
  due timestamptz not null,
  primary key (user_id, word_rank)
);

create table review_log (
  id bigserial primary key,
  user_id uuid not null references users on delete cascade,
  word_rank int not null,
  rating text not null,
  reviewed_at timestamptz not null
);

create table spins (
  date date primary key,
  wedge text not null
);

create table challenge_results (
  date date not null,
  user_id uuid not null references users on delete cascade,
  won boolean not null,
  primary key (date, user_id)
);

create table spotted (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  text text not null,
  source_url text not null,
  created_at timestamptz not null default now()
);

create table sayings (
  id serial primary key,
  italian text not null unique,
  literal text not null,
  meaning text not null
);

create table points (
  user_id uuid not null references users on delete cascade,
  date date not null,
  key text not null,
  amount int not null,
  primary key (user_id, date, key)
);

alter table users enable row level security;
alter table words enable row level security;
alter table lessons enable row level security;
alter table lesson_flags enable row level security;
alter table progress enable row level security;
alter table cards enable row level security;
alter table review_log enable row level security;
alter table spins enable row level security;
alter table challenge_results enable row level security;
alter table spotted enable row level security;
alter table sayings enable row level security;
alter table points enable row level security;
