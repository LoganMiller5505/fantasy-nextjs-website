-- AI-written fan replies under Andy Schefter tweets (lib/replies.ts), and Andy's replies to the fan
-- accounts' posts. Runs once, after 04_follow_ups_polls.sql; safe to run again.
-- Run it on the main database and on the preview branch's copy.

-- Andy's replies (the Replies tab on /andy-schefter/with_replies): an Andy tweet that answers a post
-- from one of the fan accounts (lib/personas.ts) has one row here, the post it answers. The poster
-- writes that post, or has the AI draft it. The reply itself is an ordinary content.tweet, with its
-- own images, counts and fan replies; deleting it (a soft delete) hides this with it, and purging it
-- removes this too.
create table if not exists content.tweet_parent (
  tweet_id  uuid    primary key references content.tweet on delete cascade,
  persona   text    not null,                          -- key into lib/personas.ts: a fixed account, a stan, or a crowd key with its seed
  text      text    not null check (length(text) between 1 and 1000),
  posted_on date    not null,                          -- on or before the reply's date
  replies   integer not null check (replies  >= 0),    -- counts are for show, like a tweet's
  retweets  integer not null check (retweets >= 0),
  likes     integer not null check (likes    >= 0),
  views     integer not null check (views    >= 0)
);

-- Where each tweet's fan replies stand. 'pending' while they're being written (reply_started_at says
-- since when, so a run that died can be retried); 'none' for tweets from before replies existed.
-- reply_error says why the last run failed, for the poster.
alter table content.tweet
  add column if not exists reply_status text not null default 'none'
    check (reply_status in ('none', 'pending', 'ready', 'failed')),
  add column if not exists reply_started_at timestamptz,
  add column if not exists reply_error text;

-- Which model wrote each tweet's replies, and with which version of the writing (lib/replies.ts
-- REPLY_VERSION), so "Upgrade with Flash" can find the threads still from Flash-Lite or an older
-- version and write them again, a few a day. Null for threads written before this was kept.
alter table content.tweet
  add column if not exists reply_model text,
  add column if not exists reply_version smallint;

-- When the last run on a tweet's replies ended (written, failed, or a Flash rewrite that kept the old
-- replies), for the progress panel while threads are being written or rewritten
alter table content.tweet
  add column if not exists reply_done_at timestamptz;

-- Fan replies are content.tweet_reply rows (db/04_follow_ups_polls.sql) from the fan accounts in
-- lib/personas.ts. The persona is a key into lib/personas.ts, so voices can change without touching
-- the rows. Regenerating a thread keeps Andy's follow-ups (it replaces only the fans' replies).

-- "Liked by Andy": the poster can mark a fan reply as liked by Andy, shown with his picture and a
-- heart, as on Twitter; later replies can notice it.
-- A poll (engagement farmers'): { "options": [...], "shares": [percent, ...], "votes": n }.
alter table content.tweet_reply
  add column if not exists liked_by_author boolean not null default false,
  add column if not exists poll jsonb;

-- When each reply came (minutes_after, lib/replies.ts replyDelay): sportsbooks and meme pages within
-- minutes, stans within twenty, the analysts later, ordinary fans up to hours later; a reply to a
-- reply after the one it answers. The tweet's own time of day is made up from its id
-- (lib/andy-schefter.ts tweetMinutes), since tweets only have a date.
-- Times for the replies written before there were any (all 0), by the same rules; safe to run again,
-- as it only touches threads where every reply is still at 0
with recursive delay as (
  select reply_id,
         case
           when persona like 'crowd:book:%' or persona like 'crowd:farmer:%' or persona like 'crowd:stat:%'
             or persona like 'crowd:meme:%' or persona = 'fakeandy' then floor(random() * 4)
           when persona like 'team-%' or persona = 'bandwagon' then 1 + floor(random() * 20)
           when persona in ('xfp', 'historian', 'grader') then 10 + floor(random() * 81)
           when persona = 'andy' then 5 + floor(random() * 86)
           else 5 + floor(295 * random() ^ 2)
         end::int as own
  from content.tweet_reply
), untimed as (
  select tweet_id from content.tweet_reply group by tweet_id having max(minutes_after) = 0
), timed as (
  select r.reply_id, d.own as minutes
  from content.tweet_reply r join delay d using (reply_id) join untimed using (tweet_id)
  where r.parent_id is null
  union all
  select r.reply_id, timed.minutes + greatest(1, d.own / 2)
  from content.tweet_reply r join timed on r.parent_id = timed.reply_id join delay d on d.reply_id = r.reply_id
)
update content.tweet_reply r set minutes_after = timed.minutes
from timed where r.reply_id = timed.reply_id;

-- How much of the Gemini API's free quota the fan replies have used, for the poster's usage line on
-- the Andy Schefter feed (lib/ai-usage.ts). Google offers no way to ask for usage, so the site counts
-- its own requests, and learns each model's daily limit from the error Google sends when it's hit.
create table if not exists content.ai_usage (
  day           date        not null,              -- Pacific time: Google resets daily quotas at midnight Pacific
  model         text        not null,              -- as asked for, e.g. gemini-flash-latest
  version       text,                              -- the model behind the alias, e.g. gemini-3.8-flash (from Google's quota errors)
  requests      integer     not null default 0,    -- one per round trip (each round of tool calls is one)
  input_tokens  bigint      not null default 0,
  output_tokens bigint      not null default 0,
  daily_limit   integer,                           -- requests a day, from Google's last "daily quota exceeded" error
  limited_until timestamptz,                         -- out of daily quota until then (Google's retry delay)
  updated_at    timestamptz not null default now(),
  primary key (day, model)
);
