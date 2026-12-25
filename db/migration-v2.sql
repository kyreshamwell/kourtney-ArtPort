-- Migration v2: Run this in the Supabase SQL editor to add:
--   1. Optional `month` (1-12) on `pieces`
--   2. Separate `email` and `instagram` keys in `site_content`
--   3. `posts` table for the home page message board / studio log
--   4. `journey_items` table for the About page art history scrapbook
--
-- Safe to re-run (idempotent).

-- --------------------------------------------------------- pieces.month

alter table pieces
  add column if not exists month int check (month between 1 and 12);

-- --------------------------------------------------------- site_content

insert into site_content (key, value) values
  ('email', 'kourtdoesart@gmail.com'),
  ('instagram', 'https://www.instagram.com/kourtdoesart'),
  ('location', ''),
  ('commissions', '')
on conflict (key) do update
  set value = excluded.value
  where site_content.value = '' and excluded.value <> '';

-- ---------------------------------------------------------------- posts

create table if not exists posts (
  id            uuid primary key default gen_random_uuid(),
  title         text,
  body          text not null,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists posts_created_order
  on posts (created_at desc);

create index if not exists posts_published
  on posts (is_published) where is_published;

drop trigger if exists posts_touch_updated_at on posts;
create trigger posts_touch_updated_at
  before update on posts
  for each row execute function touch_updated_at();

alter table posts enable row level security;

drop policy if exists "public reads published posts" on posts;
create policy "public reads published posts"
  on posts for select
  to anon, authenticated
  using (is_published = true);

-- -------------------------------------------------------- journey_items

create table if not exists journey_items (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  era           text,
  caption       text,
  cloudinary_id text not null unique,
  width         int  not null,
  height        int  not null,
  sort_order    int  not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists journey_items_display_order
  on journey_items (sort_order asc, created_at asc);

create index if not exists journey_items_published
  on journey_items (is_published) where is_published;

drop trigger if exists journey_items_touch_updated_at on journey_items;
create trigger journey_items_touch_updated_at
  before update on journey_items
  for each row execute function touch_updated_at();

alter table journey_items enable row level security;

drop policy if exists "public reads published journey items" on journey_items;
create policy "public reads published journey items"
  on journey_items for select
  to anon, authenticated
  using (is_published = true);
