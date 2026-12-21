"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { revalidatePath } from "next/cache"
import { POSTER_COOKIE, expectedPosterToken } from "@/lib/auth"
import { sql } from "@/lib/db"
import { isPoster } from "@/lib/poster"
import { MAX_UPLOAD_BYTES, normalizeImage } from "@/lib/tweet-images"
import { finishPoll, type PollDraft } from "@/lib/polls"
import { ANDY_KEY, CROWD_KINDS, PERSONAS, namedTeams, newCrowdKey, personaFor, type CrowdKind } from "@/lib/personas"
import { TEAMS, type TeamKey } from "@/lib/power-rankings"
import { getAiUsage } from "@/lib/ai-usage"
import {
  BEST_MODELS, addReply, draftPost, generateReplies, reactToFollowUp, replyDelay, replyProgress, rewriteReply, upgradeBacklog,
  upgradeThreads, writeWaitingReplies, type ReplyProgress,
} from "@/lib/replies"
import { FAN_VIEWS, STALE_REPLIES_MS, UUID, fillEngagement, todayCentral, type Counts } from "@/lib/tweets"
import type { PickerAccount } from "./account-list"

const PAGE = "/andy-schefter"
const MAX_TEXT = 1000
const MAX_IMAGES = 4
const MAX_REPLY = 280
const STALE = `${STALE_REPLIES_MS / 1000} seconds`

export async function posterLogin(formData: FormData) {
  const password = process.env.TWEET_PASSWORD
  if (!password || formData.get("password") !== password) redirect(`${PAGE}/login?error=1`)

  ;(await cookies()).set(POSTER_COOKIE, (await expectedPosterToken())!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  })
  redirect(PAGE)
}

export async function posterLogout() {
  ;(await cookies()).delete(POSTER_COOKIE)
}

export type PostState = { error?: string; ok?: boolean }

// Server functions can be called by a direct POST, so each one checks the poster cookie itself
export async function postTweet(_prev: PostState, formData: FormData): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }

  const fields = readFields(formData)
  if ("error" in fields) return fields
  const { text, date, counts } = fields
  const parent = readParent(formData, date, text)
  if (parent && "error" in parent) return parent

  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0)
  const alts = formData.getAll("alt").map((a) => String(a).trim().slice(0, MAX_TEXT))
  if (files.length > MAX_IMAGES) return { error: `Up to ${MAX_IMAGES} images.` }
  if (!text && files.length === 0) return { error: "Write something or add an image." }
  if (files.some((f) => f.size > MAX_UPLOAD_BYTES)) return { error: "Each image must be under 3 MB." }
  const poll = readPoll(formData, text, counts.likes)
  if (poll && "error" in poll) return poll
  if (poll && files.length) return { error: "A tweet can have images or a poll, not both." }

  let images
  try {
    images = await Promise.all(files.map(normalizeImage))
  } catch {
    return { error: "One of the images couldn't be read." }
  }

  const tweetId = crypto.randomUUID()
  await sql.transaction([
    sql`insert into content.tweet (tweet_id, posted_on, text, replies, retweets, likes, views, poll, reply_status, reply_started_at)
        values (${tweetId}, ${date}, ${text}, ${counts.replies}, ${counts.retweets}, ${counts.likes}, ${counts.views},
                ${poll ? JSON.stringify(poll.poll) : null}::jsonb, 'pending', now())`,
    ...images.map((image, position) => sql`
      insert into content.tweet_image (tweet_id, position, alt, width, height, mime, bytes)
      values (${tweetId}, ${position}, ${alts[position] || altFromName(files[position].name)},
              ${image.width}, ${image.height}, ${image.mime}, decode(${image.bytes.toString("base64")}, 'base64'))`),
    ...(parent ? [parentInsert(tweetId, parent)] : []),
  ])

  // The fans reply once the poster has their answer: writing takes a few seconds
  after(() => generateReplies(tweetId, { better: true }))

  revalidatePath(PAGE, "layout")
  return { ok: true }
}

// Edits the text, date and counts, and (with "editImages") the images: those kept, in order, with
// their alt text ("media" is an image's id, or "new" for the next file in "images"), the rest removed.
export async function updateTweet(_prev: PostState, formData: FormData): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }

  const id = String(formData.get("id") ?? "")
  if (!UUID.test(id)) return { error: "That tweet doesn't exist." }
  const fields = readFields(formData)
  if ("error" in fields) return fields
  const { text, date, counts } = fields
  const parent = readParent(formData, date, text)
  if (parent && "error" in parent) return parent

  const media = formData.has("editImages") ? await readMedia(id, formData) : null
  if (media && "error" in media) return media
  if (media && !text && media.kept.length + media.added.length === 0) return { error: "Write something or add an image." }
  const editPoll = formData.has("editPoll")
  const poll = editPoll ? readPoll(formData, text, counts.likes) : null
  if (poll && "error" in poll) return poll
  if (poll && media && media.kept.length + media.added.length > 0) return { error: "A tweet can have images or a poll, not both." }

  const rows = await sql`
    update content.tweet
    set text = ${text}, posted_on = ${date},
        replies = ${counts.replies}, retweets = ${counts.retweets}, likes = ${counts.likes}, views = ${counts.views},
        poll = case when ${editPoll} then ${poll ? JSON.stringify(poll.poll) : null}::jsonb else poll end
    where tweet_id = ${id} and deleted_at is null
      and (${text} <> '' or ${media != null} or exists (select from content.tweet_image i where i.tweet_id = ${id}))
    returning tweet_id
  `
  if (rows.length === 0) return { error: text ? "That tweet doesn't exist." : "Write something." }
  if (media) {
    // Kept images keep their order and only ever move to a lower position, one at a time, so no two
    // share a position on the way; new ones go after them
    await sql.transaction([
      sql`delete from content.tweet_image where tweet_id = ${id} and image_id <> all(${media.kept.map((k) => k.id)}::uuid[])`,
      ...media.kept.map((k, position) => sql`
        update content.tweet_image set position = ${position}, alt = ${k.alt} where image_id = ${k.id} and tweet_id = ${id}`),
      ...media.added.map(({ image, alt }, i) => sql`
        insert into content.tweet_image (tweet_id, position, alt, width, height, mime, bytes)
        values (${id}, ${media.kept.length + i}, ${alt}, ${image.width}, ${image.height}, ${image.mime},
                decode(${image.bytes.toString("base64")}, 'base64'))`),
    ])
  }
  if (parent) {
    await sql`
      update content.tweet_parent set persona = ${parent.persona}, text = ${parent.text}, posted_on = ${parent.date}
      where tweet_id = ${id}
    `
  }

  revalidatePath(PAGE, "layout")
  return { ok: true }
}

// The images an edit leaves on a tweet: those it keeps (its own, in their stored order) and new ones
async function readMedia(id: string, formData: FormData) {
  const media = formData.getAll("media").map(String)
  const alts = formData.getAll("alt").map((a) => String(a).trim().slice(0, MAX_TEXT))
  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0)
  if (media.length > MAX_IMAGES) return { error: `Up to ${MAX_IMAGES} images.` }
  const ids = media.filter((m) => m !== "new")
  if (new Set(ids).size !== ids.length) return { error: "The same image was sent twice. Reload and try again." }
  if (media.filter((m) => m === "new").length !== files.length) return { error: "One of the images didn't upload. Try again." }
  if (files.some((f) => f.size > MAX_UPLOAD_BYTES)) return { error: "Each image must be under 3 MB." }

  const stored = new Map((await sql`select image_id, position from content.tweet_image where tweet_id = ${id}`)
    .map((r) => [r.image_id as string, r.position as number]))
  const kept: { id: string; alt: string; position: number }[] = []
  const fresh: { file: File; alt: string }[] = []
  for (const [i, m] of media.entries()) {
    if (m === "new") fresh.push({ file: files[fresh.length], alt: alts[i] ?? "" })
    else if (stored.has(m)) kept.push({ id: m, alt: alts[i] ?? "", position: stored.get(m)! })
    else return { error: "The tweet's images changed elsewhere. Reload and try again." }
  }
  kept.sort((a, b) => a.position - b.position)

  try {
    const added = await Promise.all(fresh.map(async ({ file, alt }) => ({ image: await normalizeImage(file), alt: alt || altFromName(file.name) })))
    return { kept, added }
  } catch {
    return { error: "One of the images couldn't be read." }
  }
}

// Deleting only marks the tweet, so it can be undone with restoreTweet. Tweets deleted over a week ago
// are removed for good (with their images) whenever another is deleted.
export async function deleteTweet(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql.transaction([
    sql`update content.tweet set deleted_at = now() where tweet_id = ${id} and deleted_at is null`,
    sql`delete from content.tweet where deleted_at < now() - interval '7 days'`,
  ])
  revalidatePath(PAGE, "layout")
}

export async function restoreTweet(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql`update content.tweet set deleted_at = null where tweet_id = ${id}`
  revalidatePath(PAGE, "layout")
}

// Why Flash can't write now (out of free requests for the day), or nothing
async function flashOut(): Promise<string | undefined> {
  if (BEST_MODELS.length === 0) return "There's no Flash model to write with (AI_MODEL lists only Flash-Lite)."
  const usage = await getAiUsage(BEST_MODELS)
  if (!usage.every((u) => u.outUntil)) return
  const back = usage.map((u) => u.outUntil).filter((t): t is string => !!t).sort()[0]
  const at = new Date(back).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", hour: "numeric", minute: "2-digit" })
  return `Flash is out of free requests for today; it's back ${at} (Central).`
}

// Writes a tweet's fan replies again with Flash. A thread that has replies is rewritten with Flash
// only, and keeps its replies if Flash can't (so it never drops back to Flash-Lite); one with none
// (never written, or failed) falls back to Flash-Lite. Refused while a run is still going, unless
// it's gone on so long that it must have died.
export async function regenerateReplies(id: string): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof id !== "string" || !UUID.test(id)) return { error: "That tweet doesn't exist." }
  const [has] = await sql`select from content.tweet_reply where tweet_id = ${id} and persona <> ${ANDY_KEY} limit 1`
  if (has) {
    const out = await flashOut()
    if (out) return { error: `${out} These replies stay till then.` }
  }
  const rows = await sql`
    update content.tweet set reply_status = 'pending', reply_started_at = now(), reply_error = null
    where tweet_id = ${id} and deleted_at is null
      and (reply_status <> 'pending' or reply_started_at is null
           or reply_started_at < now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval)
    returning tweet_id
  `
  if (rows.length === 0) return { error: "Replies are already being written." }

  after(() => generateReplies(id, has ? { upgrade: true } : { better: true }))
  revalidatePath(PAGE, "layout")
  return { ok: true }
}

// Writes fan replies for the tweets waiting for them (never written, failed, or a run that died),
// in the background (writeWaitingReplies). One run at a time: a
// second would only race the first for the free tier's rate limit.
export async function writeMissingReplies(): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  const [row] = await sql`
    select count(*) filter (where reply_status in ('none', 'failed')
                              or (reply_status = 'pending' and reply_started_at < now() - ${STALE}::interval)) as waiting,
           count(*) filter (where reply_status = 'pending' and reply_started_at >= now() - ${STALE}::interval) as writing
    from content.tweet where deleted_at is null
  `
  if (Number(row.writing) > 0) return { error: "Replies are already being written." }
  if (Number(row.waiting) === 0) return { error: "Every tweet already has replies." }

  after(writeWaitingReplies)
  revalidatePath(PAGE, "layout")
  return { ok: true }
}

// "Regenerate all": writes the threads not yet written by Flash (or with an older version of the
// writing) again with Flash, oldest first, in the background (upgradeThreads); threads already
// written by Flash with the current writing are skipped. Flash has about 20 free requests a day, so
// a run stops when it runs out; the next run picks up where it stopped.
export async function upgradeAllReplies(): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  const [busy] = await sql`
    select from content.tweet
    where deleted_at is null and reply_status = 'pending' and reply_started_at >= now() - ${STALE}::interval
    limit 1
  `
  if (busy) return { error: "Replies are already being written. Try again once they're done." }
  const out = await flashOut()
  if (out) return { error: `${out} The rest wait till then.` }
  if ((await upgradeBacklog()) === 0) return { error: "Every thread is already written by Flash." }

  after(upgradeThreads)
  revalidatePath(PAGE, "layout")
  return { ok: true }
}

export type RunProgress = ReplyProgress & {
  // Flash's requests today, its daily limit if Google has said it, and when it's back if it's out
  flash: { requests: number; dailyLimit: number | null; outUntil: string | null } | null
}

// For posters: how a run of fan replies is going (replies-status.tsx's progress panel). `since` is
// when the poster started it; anything unreadable, or more than a day back, means the last hour.
export async function getRunProgress(since: string): Promise<RunProgress | null> {
  if (!(await isPoster())) return null
  const at = Date.parse(String(since))
  const from = Number.isFinite(at) && at > Date.now() - 86_400_000 ? new Date(at) : new Date(Date.now() - 3_600_000)
  const [progress, usage] = await Promise.all([replyProgress(from), BEST_MODELS.length ? getAiUsage(BEST_MODELS.slice(0, 1)) : []])
  const flash = usage[0] ? { requests: usage[0].requests, dailyLimit: usage[0].dailyLimit, outUntil: usage[0].outUntil } : null
  return { ...progress, flash }
}

// `poll`: the reply's poll as edited (null to remove it); left out, the poll stays as it is
export async function updateReply(id: string, text: string, poll?: PollDraft | null): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof id !== "string" || !UUID.test(id)) return { error: "That reply doesn't exist." }
  text = String(text ?? "").trim()
  if (!text) return { error: "Write something." }
  if (text.length > MAX_REPLY) return { error: `Keep it to ${MAX_REPLY} characters.` }
  const [row] = await sql`select likes from content.tweet_reply where reply_id = ${id}`
  if (!row) return { error: "That reply doesn't exist." }
  const made = poll ? finishPoll(poll, row.likes as number) : null
  if (made && "error" in made) return made
  const rows = await sql`
    update content.tweet_reply
    set text = ${text}, poll = case when ${poll !== undefined} then ${made ? JSON.stringify(made.poll) : null}::jsonb else poll end
    where reply_id = ${id} returning reply_id
  `
  if (rows.length === 0) return { error: "That reply doesn't exist." }
  revalidatePath(PAGE, "layout")
  return { ok: true }
}

// A whole-thread run replaces every reply of its tweet, so single replies wait for it to finish
async function threadBusy(tweetId: string) {
  const [row] = await sql`
    select reply_status = 'pending' and reply_started_at >= now() - ${`${STALE_REPLIES_MS / 1000} seconds`}::interval as busy
    from content.tweet where tweet_id = ${tweetId} and deleted_at is null
  `
  return row ? Boolean(row.busy) : null
}

const BUSY = "The fans are writing this tweet's replies right now. Try again once they're done."

// Writes one reply again, and the replies under it. Waits for the model: a few seconds, longer the
// first time a week's playoff odds are needed.
export async function rewriteFanReply(id: string): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof id !== "string" || !UUID.test(id)) return { error: "That reply doesn't exist." }
  const [reply] = await sql`select tweet_id from content.tweet_reply where reply_id = ${id}`
  if (!reply) return { error: "That reply doesn't exist." }
  const busy = await threadBusy(reply.tweet_id as string)
  if (busy == null) return { error: "That tweet doesn't exist." }
  if (busy) return { error: BUSY }

  const result = await rewriteReply(id)
  revalidatePath(PAGE, "layout")
  return result.error ? result : { ok: true }
}

// One more reply, from the account the poster picked, to the tweet or (parentId) to a reply.
// `persona`: a fixed account's key, or "new:<kind>" for a new crowd account of that kind.
export async function addFanReply(tweetId: string, persona: string, parentId: string | null): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof tweetId !== "string" || !UUID.test(tweetId)) return { error: "That tweet doesn't exist." }
  if (parentId != null && (typeof parentId !== "string" || !UUID.test(parentId))) return { error: "That reply doesn't exist." }
  const known = PERSONAS.some((p) => p.key === persona) || (typeof persona === "string" && persona.startsWith("new:") && persona.slice(4) in CROWD_KINDS)
  if (!known) return { error: "There's no such account." }
  const busy = await threadBusy(tweetId)
  if (busy == null) return { error: "That tweet doesn't exist." }
  if (busy) return { error: BUSY }

  const result = await addReply(tweetId, persona, parentId)
  revalidatePath(PAGE, "layout")
  return result.error ? result : { ok: true }
}

// A follow-up from Andy under his own tweet, written by the poster (never by the AI), first in the
// thread like a self-reply on Twitter. Then one or two fans answer it; if they can't, the follow-up
// still stands and `warning` says why.
export async function addFollowUp(tweetId: string, text: string): Promise<PostState & { warning?: string }> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof tweetId !== "string" || !UUID.test(tweetId)) return { error: "That tweet doesn't exist." }
  text = String(text ?? "").trim()
  if (!text) return { error: "Write something." }
  if (text.length > MAX_REPLY) return { error: `Keep it to ${MAX_REPLY} characters.` }
  const busy = await threadBusy(tweetId)
  if (busy == null) return { error: "That tweet doesn't exist." }
  if (busy) return { error: BUSY }

  // After his other follow-ups, ahead of every fan reply; likes a small share of the tweet's
  const [row] = await sql`
    insert into content.tweet_reply (tweet_id, parent_id, persona, text, likes, position, minutes_after)
    select t.tweet_id, null, ${ANDY_KEY}, ${text}, round(t.likes * (0.03 + random() * 0.12))::int,
           coalesce((select max(position) from content.tweet_reply where tweet_id = t.tweet_id and persona = ${ANDY_KEY}) + 1, -1000),
           ${replyDelay(ANDY_KEY)}
    from content.tweet t where t.tweet_id = ${tweetId} and t.deleted_at is null
    returning reply_id
  `
  if (!row) return { error: "That tweet doesn't exist." }
  revalidatePath(PAGE, "layout")

  const reacted = await reactToFollowUp(tweetId, row.reply_id as string)
  revalidatePath(PAGE, "layout")
  return reacted.error ? { ok: true, warning: `Posted, but the fans couldn't answer it: ${reacted.error}` } : { ok: true }
}

// "Liked by Andy" on a fan reply, on or off
export async function toggleAuthorLike(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql`update content.tweet_reply set liked_by_author = not liked_by_author where reply_id = ${id} and persona <> ${ANDY_KEY}`
  revalidatePath(PAGE, "layout")
}

// Deletes for good, with the replies to it
export async function deleteReply(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql`delete from content.tweet_reply where reply_id = ${id}`
  revalidatePath(PAGE, "layout")
}

// "Write it for me" on the Replies tab: has the AI draft the post Andy is replying to, from the account
// picked (a fixed account's key, a crowd account's key, or "new:<kind>"), as of the date given (blank:
// today). `idea`: what the poster typed in the box, if anything. Returns the account it was written as,
// so a new crowd account posts as the one that was drafted.
export async function draftParentPost(account: string, date: string, idea: string): Promise<{ error?: string; account?: PickerAccount; text?: string }> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof account !== "string" || !knownAccount(account)) return { error: "Pick the account Andy is replying to." }
  date = String(date ?? "").trim() || todayCentral()
  if (!isValidDate(date)) return { error: "That date isn't valid." }

  const result = await draftPost(account, date, String(idea ?? "").slice(0, MAX_TEXT))
  if (result.error || !result.key || !result.text) return { error: result.error ?? "The model wrote nothing. Try again." }
  const { key, name, handle, verified, avatar, kind } = personaFor(result.key)
  return { account: { key, name, handle, verified, avatar, kind }, text: result.text }
}

// A crowd account's key, with its seed (lib/personas.ts)
const CROWD_KEY = /^crowd:(fan-[a-z]+|replyguy|book|meme|farmer|stat):[0-9a-z]+$/

// An account a reply can answer: a fixed account or stan, a crowd account (a real one, not a stand-in
// for a deleted key), or "new:<kind>" for a new crowd account
function knownAccount(key: string) {
  if (PERSONAS.some((p) => p.key === key)) return true
  if (CROWD_KEY.test(key)) return personaFor(key).kind === "crowd"
  return key.startsWith("new:") && key.slice(4) in CROWD_KINDS
}

type Parent = { persona: string; text: string; date: string }

// The fan account's post that Andy's tweet replies to, from the composer's or the editor's
// "Replying to" fields. Null for one of Andy's own posts (no such fields). A new crowd account
// ("new:<kind>") is made up here; a fan's team is one the posts name, or any team.
function readParent(formData: FormData, replyDate: string, replyText: string): Parent | { error: string } | null {
  if (!formData.has("parentAccount")) return null
  const account = String(formData.get("parentAccount") ?? "")
  if (!knownAccount(account)) return { error: "Pick the account Andy is replying to." }
  const text = String(formData.get("parentText") ?? "").trim()
  if (!text) return { error: "Write the post Andy is replying to." }
  if (text.length > MAX_TEXT) return { error: `Keep their post to ${MAX_TEXT} characters.` }
  const date = String(formData.get("parentDate") ?? "").trim() || replyDate
  if (!isValidDate(date)) return { error: "Their post's date isn't valid." }
  if (date > replyDate) return { error: "Their post can't be dated after Andy's reply." }

  let persona = account
  if (account.startsWith("new:")) {
    const kind = account.slice(4) as CrowdKind
    const teams = namedTeams(`${text}\n${replyText}`)
    const pool = teams.length ? teams : (Object.keys(TEAMS) as TeamKey[])
    persona = newCrowdKey(kind, kind === "fan" ? pool[Math.floor(Math.random() * pool.length)] : undefined)
  }
  return { persona, text, date }
}

// Stores the post a new reply answers, with made-up counts that fit an account with far fewer
// followers than Andy
function parentInsert(tweetId: string, parent: Parent) {
  const c = fillEngagement({}, FAN_VIEWS)
  return sql`
    insert into content.tweet_parent (tweet_id, persona, text, posted_on, replies, retweets, likes, views)
    values (${tweetId}, ${parent.persona}, ${parent.text}, ${parent.date}, ${c.replies}, ${c.retweets}, ${c.likes}, ${c.views})`
}

// The fields shared by posting and editing. A blank date means today; blank counts are made up to
// match the others (fillEngagement).
function readFields(formData: FormData) {
  const text = String(formData.get("text") ?? "").trim()
  if (text.length > MAX_TEXT) return { error: `Keep it to ${MAX_TEXT} characters.` }

  const date = String(formData.get("date") ?? "").trim() || todayCentral()
  if (!isValidDate(date)) return { error: "That date isn't valid." }

  const given: Counts = {}
  for (const key of ["replies", "retweets", "likes", "views"] as const) {
    const raw = String(formData.get(key) ?? "").trim()
    if (!raw) continue
    if (!/^\d{1,10}$/.test(raw) || Number(raw) > 2 ** 31 - 1) return { error: `${key[0].toUpperCase() + key.slice(1)} must be a whole number.` }
    given[key] = Number(raw)
  }
  return { text, date, counts: fillEngagement(given) }
}

// The poll sent with a tweet ("poll", as JSON), if any: a question (the tweet's text) is needed
function readPoll(formData: FormData, text: string, likes: number) {
  const raw = String(formData.get("poll") ?? "")
  if (!raw) return null
  if (!text) return { error: "A poll needs a question: write it in the tweet." }
  try {
    return finishPoll(JSON.parse(raw), likes)
  } catch {
    return { error: "That poll couldn't be read." }
  }
}

// "YYYY-MM-DD" that's a real calendar date (no Feb 30)
function isValidDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const d = new Date(`${date}T00:00Z`)
  return !isNaN(d.getTime()) && d.toISOString().startsWith(date)
}

// "RobertLosing.png" → "Robert Losing", "dillon_relegation.jpg" → "dillon relegation"
function altFromName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim()
}
