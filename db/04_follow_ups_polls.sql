-- Andy Schefter's follow-ups and polls. Runs once, after 03_content.sql; safe to run again.
-- Run it on the main database and on the preview branch's copy.

-- One reply under a tweet. Andy's follow-ups under his own tweets are rows with persona 'andy', at
-- negative positions so they come first. A reply to a reply has a parent; deleting a reply takes its
-- replies too.
create table if not exists content.tweet_reply (
  reply_id      uuid        primary key default gen_random_uuid(),
  tweet_id      uuid        not null references content.tweet on delete cascade,
  parent_id     uuid        references content.tweet_reply on delete cascade,  -- null: replying to the tweet
  persona       text        not null,                                         -- who wrote it ('andy')
  text          text        not null check (length(text) between 1 and 25000),
  likes         integer     not null check (likes >= 0),
  position      smallint    not null,                                         -- order within the thread
  minutes_after integer     not null default 0 check (minutes_after >= 0),    -- when it came, after its tweet
  created_at    timestamptz not null default now()
);
-- On a database where tweet_reply came from an earlier version of this file
alter table content.tweet_reply
  add column if not exists minutes_after integer not null default 0 check (minutes_after >= 0);
create index if not exists tweet_reply_tweet_id_position_idx on content.tweet_reply (tweet_id, position);

-- Tweets and follow-ups up to 25,000 characters, a safety net far above anything typed (the forms
-- show x/1000 only as a guide). Replaces 03's 1,000 on tweets and an earlier version of this file's
-- 280 on follow-ups.
alter table content.tweet drop constraint if exists tweet_text_check;
alter table content.tweet add constraint tweet_text_check check (length(text) <= 25000);
alter table content.tweet_reply drop constraint if exists tweet_reply_text_check;
alter table content.tweet_reply add constraint tweet_reply_text_check check (length(text) between 1 and 25000);

-- A poll on one of Andy's tweets, set by the poster: { "options": [...], "shares": [percent, ...], "votes": n }
alter table content.tweet
  add column if not exists poll jsonb;
