import "server-only"
import { sql } from "@/lib/db"
import type { Reply, ReplyStatus, Tweet } from "@/lib/andy-schefter"

const MEDIA = "/andy-schefter/media/"

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// A run of reply writing that started longer ago than this has died (a crashed or timed-out
// function), so it can be retried. Longer than the feed page's maxDuration (300 s), which is the
// most a run, even a batch of tweets queued behind each other, can last.
export const STALE_REPLIES_MS = 6 * 60_000

// The post a reply answers, as JSON (null for Andy's own posts). Needs content.tweet_parent as p.
const PARENT = `case when p.tweet_id is null then null else json_build_object(
  'persona', p.persona, 'text', p.text, 'date', to_char(p.posted_on, 'YYYY-MM-DD'),
  'replies', p.replies, 'retweets', p.retweets, 'likes', p.likes, 'views', p.views) end`

// Andy's follow-ups under a tweet (persona 'andy' in lib/personas.ts), in order, as JSON. Needs
// content.tweet as t.
const FOLLOW_UPS = `coalesce((select json_agg(json_build_object('id', f.reply_id, 'text', f.text, 'likes', f.likes) order by f.position)
  from content.tweet_reply f where f.tweet_id = t.tweet_id and f.persona = 'andy'), '[]')`

// The feed's tweets, newest first: Andy's own posts (the Posts tab), or his replies to the fan
// accounts' posts, each with the post it answers (`replies`, the Replies tab). Image bytes stay in the
// database; each image is fetched from its own URL.
export async function getTweets({ replies = false } = {}): Promise<Tweet[]> {
  const rows = await sql`
    select t.tweet_id as id,
           to_char(t.posted_on, 'YYYY-MM-DD') as date,
           t.text, t.replies, t.retweets, t.likes, t.views, t.poll,
           case when t.reply_status = 'ready' then coalesce(t.reply_model, '') end as "replyModel",
           case when t.reply_status = 'ready' then t.reply_version end as "replyVersion",
           coalesce(t.reply_status = 'pending' and t.reply_started_at >= now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval, false) as "replyWriting",
           coalesce(
             json_agg(json_build_object('id', i.image_id, 'src', ${MEDIA} || i.image_id, 'alt', i.alt, 'width', i.width, 'height', i.height)
                      order by i.position)
               filter (where i.image_id is not null),
             '[]') as images,
           ${sql.unsafe(PARENT)} as parent,
           ${sql.unsafe(FOLLOW_UPS)} as "followUps"
    from content.tweet t
    left join content.tweet_image i using (tweet_id)
    left join content.tweet_parent p using (tweet_id)
    where t.deleted_at is null and (p.tweet_id is not null) = ${replies}
    group by t.tweet_id, p.tweet_id
    order by t.posted_on desc, t.created_at desc
  `
  return rows as Tweet[]
}

// Tweets still without fan replies: never written, failed, or a run that died ('missing'), and
// tweets whose replies are being written now ('writing'). For the poster's bar on the feed.
export async function getReplyBacklog() {
  const [row] = await sql`
    select count(*) filter (where reply_status in ('none', 'failed')
                              or (reply_status = 'pending' and reply_started_at < now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval))::int as missing,
           count(*) filter (where reply_status = 'pending'
                              and reply_started_at >= now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval)::int as writing
    from content.tweet
    where deleted_at is null
  `
  return row as { missing: number; writing: number }
}

export type TweetWithReplies = Tweet & {
  replyStatus: ReplyStatus; replyError: string | null; replyStale: boolean; replyThread: Reply[]
}

// One tweet with its fan replies, for its status page. Null if there's no such tweet or it was deleted.
export async function getTweet(id: string): Promise<TweetWithReplies | null> {
  if (!UUID.test(id)) return null
  const [[tweet], replies] = await Promise.all([
    sql`
      select t.tweet_id as id,
             to_char(t.posted_on, 'YYYY-MM-DD') as date,
             t.text, t.replies, t.retweets, t.likes, t.views, t.poll,
             t.reply_status as "replyStatus", t.reply_error as "replyError", t.reply_model as "replyModel", t.reply_version as "replyVersion",
             coalesce(t.reply_started_at < now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval, false) as "replyStale",
             coalesce(
               json_agg(json_build_object('id', i.image_id, 'src', ${MEDIA} || i.image_id, 'alt', i.alt, 'width', i.width, 'height', i.height)
                        order by i.position)
                 filter (where i.image_id is not null),
               '[]') as images,
             ${sql.unsafe(PARENT)} as parent
      from content.tweet t
      left join content.tweet_image i using (tweet_id)
      left join content.tweet_parent p using (tweet_id)
      where t.tweet_id = ${id} and t.deleted_at is null
      group by t.tweet_id, p.tweet_id
    `,
    sql`
      select reply_id as id, parent_id as "parentId", persona, text, likes, liked_by_author as liked,
             minutes_after as "minutesAfter", poll
      from content.tweet_reply
      where tweet_id = ${id}
      order by position
    `,
  ])
  if (!tweet) return null
  const t = tweet as Omit<TweetWithReplies, "replyThread">
  return { ...t, replyThread: nest(replies as FlatReply[], t.parent?.persona) }
}

type FlatReply = Omit<Reply, "replies"> & { parentId: string | null }

// Rows in thread order → a tree, in Twitter's order: Andy's follow-ups first (in their order), then
// the replies of the account Andy answered (`answered`, for one of his replies), then the rest by
// likes; replies to a reply in the order they came.
function nest(rows: FlatReply[], answered?: string): Reply[] {
  const byId = new Map(rows.map((r): [string, Reply] => [r.id, {
    id: r.id, persona: r.persona, text: r.text, likes: r.likes, liked: r.liked, minutesAfter: r.minutesAfter, poll: r.poll, replies: [],
  }]))
  const top: Reply[] = []
  for (const row of rows) {
    const reply = byId.get(row.id)!
    const parent = row.parentId ? byId.get(row.parentId) : undefined
    ;(parent ? parent.replies : top).push(reply)
  }
  for (const reply of byId.values()) reply.replies.sort((a, b) => a.minutesAfter - b.minutesAfter)
  const rank = (r: Reply) => (r.persona === "andy" ? 0 : r.persona === answered ? 1 : 2)
  // A stable sort: follow-ups keep their order
  return top.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? 0 : b.likes - a.likes))
}

// One stored image, or null if there's no such id or its tweet was deleted
export async function getImage(id: string) {
  const [row] = await sql`
    select i.mime, encode(i.bytes, 'base64') as b64
    from content.tweet_image i join content.tweet t using (tweet_id)
    where i.image_id = ${id} and t.deleted_at is null
  `
  return row ? { mime: row.mime as string, bytes: Buffer.from(row.b64 as string, "base64") } : null
}

export type Counts = { replies?: number; retweets?: number; likes?: number; views?: number }

const MAX_INT = 2 ** 31 - 1
const between = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

// How many views a post gets when none of its counts are given: Andy's, and a fan account's (the
// posts Andy replies to), which has far fewer followers
export const ANDY_VIEWS: [number, number] = [100_000, 4_000_000]
export const FAN_VIEWS: [number, number] = [2_000, 150_000]

// Fills in any counts left blank, in proportions like the real tweets: views in `views` (Andy's
// 100k–4M by default), likes 0.7–3.5% of views, reposts 12–20% of likes, replies 2–6% of likes. The
// first count given (views, then likes, reposts, replies) sets the scale for the blank ones, so a big
// like count gets a big view count. Given counts are kept as is.
export function fillEngagement(given: Counts, views: [number, number] = ANDY_VIEWS): Required<Counts> {
  const likeRate = between(0.007, 0.035)
  const perView = {
    views: 1,
    likes: likeRate,
    retweets: likeRate * between(0.12, 0.2),
    replies: likeRate * between(0.02, 0.06),
  }
  const anchor = (["views", "likes", "retweets", "replies"] as const).find((k) => given[k] !== undefined)
  const scale = anchor ? given[anchor]! / perView[anchor] : 10 ** between(Math.log10(views[0]), Math.log10(views[1]))
  const fill = (k: keyof Counts) => given[k] ?? Math.min(MAX_INT, Math.round(scale * perView[k]))

  return { replies: fill("replies"), retweets: fill("retweets"), likes: fill("likes"), views: fill("views") }
}

// en-CA formats dates as YYYY-MM-DD
const central = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" })

// Today on league time (Auburn), as "YYYY-MM-DD"
export function todayCentral() {
  return central.format(new Date())
}
