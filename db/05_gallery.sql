-- The slander gallery, added to on the site by editors (EDITOR_PASSWORD). Runs once, after
-- 04_follow_ups_polls.sql. The gallery's original media (74 items that used to be hard-coded in
-- lib/gallery.ts and public/slander-gallery) was moved in afterwards by a one-off script,
-- scripts/import-gallery.mts, run on 2026-11-20 and since deleted (see commit 46e9886).

-- One meme, screenshot, graphic or video in the slander gallery
create table content.gallery_item (
  item_id      uuid    primary key,                         -- set by the app, so the item and its images insert together
  kind         text    not null check (kind in ('image', 'video', 'youtube')),
  title        text    not null check (length(title) between 1 and 200),
  posted_on    date    not null,
  type         text    not null check (type in ('meme', 'text', 'graphic', 'espn', 'video')),
  creator_id   smallint references league.manager,          -- null: unknown
  hall_of_fame boolean not null default false,
  width        integer not null check (width  > 0),         -- of the image or video, so tiles are sized before they load
  height       integer not null check (height > 0),
  video_url    text,                                        -- kind 'video': its Vercel Blob URL (too big to go through a function)
  youtube_id   text,                                        -- kind 'youtube'
  created_at   timestamptz not null default now(),          -- orders items posted on the same day
  deleted_at   timestamptz,                                 -- set by Delete so it can be undone; purged after 7 days
  check ((kind = 'video') = (video_url is not null)),
  check ((kind = 'youtube') = (youtube_id is not null))
);

-- The image itself, or a video's poster frame, in two sizes. Kept apart from gallery_item so listing
-- the gallery never reads image bytes.
create table content.gallery_image (
  image_id uuid primary key default gen_random_uuid(),       -- also its URL, so it's unguessable and cacheable forever
  item_id  uuid not null references content.gallery_item on delete cascade,
  size     text not null check (size in ('full', 'thumb')),  -- full fits 2048×2048; thumb fits 800×800, for the grid
  mime     text not null check (mime in ('image/webp', 'image/gif')),
  bytes    bytea not null,
  unique (item_id, size)
);

-- Who an item is about
create table content.gallery_person (
  item_id    uuid     not null references content.gallery_item on delete cascade,
  manager_id smallint not null references league.manager,
  primary key (item_id, manager_id)
);
