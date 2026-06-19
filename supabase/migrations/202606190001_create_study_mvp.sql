create extension if not exists pgcrypto;

create table content_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  source_type text not null default 'text',
  raw_text text not null,
  word_count int not null default 0,
  title text null,
  summary text null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'failed')),
  error_message text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table key_points (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references content_items(id) on delete cascade,
  text text not null,
  importance int not null default 1 check (importance between 1 and 5),
  created_at timestamptz not null default now()
);

create table quiz_questions (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references content_items(id) on delete cascade,
  related_kp_id uuid null references key_points(id) on delete set null,
  question text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  explanation text null,
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_at timestamptz not null default now()
);

create table flashcards (
  id uuid primary key default gen_random_uuid(),
  content_item_id uuid not null references content_items(id) on delete cascade,
  related_kp_id uuid null references key_points(id) on delete set null,
  front text not null,
  back text not null,
  created_at timestamptz not null default now()
);

create table attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  content_item_id uuid not null references content_items(id) on delete cascade,
  flashcard_id uuid null references flashcards(id) on delete set null,
  quiz_question_id uuid null references quiz_questions(id) on delete set null,
  related_kp_id uuid null references key_points(id) on delete set null,
  answer_index int null check (answer_index is null or answer_index between 0 and 3),
  is_correct boolean null,
  time_spent_seconds int null check (time_spent_seconds is null or time_spent_seconds >= 0),
  attempted_at timestamptz not null default now()
);

create table review_schedule (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  content_item_id uuid not null references content_items(id) on delete cascade,
  next_review_at timestamptz not null,
  last_reviewed_at timestamptz null,
  interval_stage int not null default 0,
  ease_factor numeric not null default 2.5,
  repetition_count int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, content_item_id)
);

create index content_items_user_status_idx on content_items (user_id, status, created_at desc);
create index key_points_content_idx on key_points (content_item_id);
create index quiz_questions_content_idx on quiz_questions (content_item_id);
create index flashcards_content_idx on flashcards (content_item_id);
create index attempts_content_user_idx on attempts (content_item_id, user_id, attempted_at desc);
create index review_schedule_due_idx on review_schedule (user_id, next_review_at);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger content_items_set_updated_at
before update on content_items
for each row execute function set_updated_at();

alter table content_items enable row level security;
alter table key_points enable row level security;
alter table quiz_questions enable row level security;
alter table flashcards enable row level security;
alter table attempts enable row level security;
alter table review_schedule enable row level security;

create policy content_items_owner_select on content_items
  for select using (auth.uid() = user_id);
create policy attempts_owner_select on attempts
  for select using (auth.uid() = user_id);
create policy review_schedule_owner_select on review_schedule
  for select using (auth.uid() = user_id);

create policy key_points_owner_select on key_points
  for select using (
    exists (
      select 1 from content_items
      where content_items.id = key_points.content_item_id
      and content_items.user_id = auth.uid()
    )
  );

create policy quiz_questions_owner_select on quiz_questions
  for select using (
    exists (
      select 1 from content_items
      where content_items.id = quiz_questions.content_item_id
      and content_items.user_id = auth.uid()
    )
  );

create policy flashcards_owner_select on flashcards
  for select using (
    exists (
      select 1 from content_items
      where content_items.id = flashcards.content_item_id
      and content_items.user_id = auth.uid()
    )
  );

