-- Portfolio schema. Run this in the Supabase SQL editor.
--
-- Security model:
--   * The browser only ever holds the anon key and can only SELECT published rows.
--   * Every write goes through a Next.js route handler using the service role key,
--     which bypasses RLS. There are deliberately no INSERT/UPDATE/DELETE policies.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- pieces

create table if not exists pieces (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  medium        text,
  year          int,
  dimensions    text,
  description   text,

  -- Cloudinary public_id, e.g. "gallery/abc123". Never a URL: the delivery URL
  -- is signed and built at render time so sizes and watermark stay changeable.
  cloudinary_id text not null unique,
  width         int  not null,
  height        int  not null,

  sort_order    int     not null default 0,
  is_published  boolean not null default true,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists pieces_display_order
  on pieces (sort_order asc, created_at desc);

create index if not exists pieces_published
  on pieces (is_published) where is_published;

-- ---------------------------------------------------------- site_content

-- Free text she can edit without a deploy: bio, artist statement, contact line.
create table if not exists site_content (
  key        text primary key,
  value      text not null default '',
  updated_at timestamptz not null default now()
);

insert into site_content (key, value) values
  ('bio', ''),
  ('statement', ''),
  ('contact', '')
on conflict (key) do nothing;

-- ------------------------------------------------------------- updated_at

create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pieces_touch_updated_at on pieces;
create trigger pieces_touch_updated_at
  before update on pieces
  for each row execute function touch_updated_at();

drop trigger if exists site_content_touch_updated_at on site_content;
create trigger site_content_touch_updated_at
  before update on site_content
  for each row execute function touch_updated_at();

-- ------------------------------------------------------------------- RLS

alter table pieces        enable row level security;
alter table site_content  enable row level security;

drop policy if exists "public reads published pieces" on pieces;
create policy "public reads published pieces"
  on pieces for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "public reads site content" on site_content;
create policy "public reads site content"
  on site_content for select
  to anon, authenticated
  using (true);
