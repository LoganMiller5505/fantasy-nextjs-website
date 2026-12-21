"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { POSTER_COOKIE, expectedPosterToken } from "@/lib/auth"
import { sql } from "@/lib/db"
import { isPoster } from "@/lib/poster"
import { MAX_UPLOAD_BYTES, normalizeImage } from "@/lib/tweet-images"
import { followUpDelay } from "@/lib/andy-schefter"
import { finishPoll } from "@/lib/polls"
import { fillEngagement, todayCentral, type Counts } from "@/lib/tweets"

const PAGE = "/andy-schefter"
const MAX_ALT = 1000
// A safety net far above anything typed; the forms only count to TEXT_GUIDE (1000) as a guide
const MAX_TEXT = 25000
const TOO_LONG = { error: `Keep it under ${MAX_TEXT.toLocaleString("en-US")} characters.` }
const MAX_IMAGES = 4
// Andy's follow-ups are content.tweet_reply rows with this persona
const ANDY_KEY = "andy"
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

  const files = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0)
  const alts = formData.getAll("alt").map((a) => String(a).trim().slice(0, MAX_ALT))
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
    sql`insert into content.tweet (tweet_id, posted_on, text, replies, retweets, likes, views, poll)
        values (${tweetId}, ${date}, ${text}, ${counts.replies}, ${counts.retweets}, ${counts.likes}, ${counts.views},
                ${poll ? JSON.stringify(poll.poll) : null}::jsonb)`,
    ...images.map((image, position) => sql`
      insert into content.tweet_image (tweet_id, position, alt, width, height, mime, bytes)
      values (${tweetId}, ${position}, ${alts[position] || altFromName(files[position].name)},
              ${image.width}, ${image.height}, ${image.mime}, decode(${image.bytes.toString("base64")}, 'base64'))`),
  ])

  revalidatePath(PAGE)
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

  revalidatePath(PAGE)
  return { ok: true }
}

// The images an edit leaves on a tweet: those it keeps (its own, in their stored order) and new ones
async function readMedia(id: string, formData: FormData) {
  const media = formData.getAll("media").map(String)
  const alts = formData.getAll("alt").map((a) => String(a).trim().slice(0, MAX_ALT))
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
  revalidatePath(PAGE)
}

export async function restoreTweet(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql`update content.tweet set deleted_at = null where tweet_id = ${id}`
  revalidatePath(PAGE)
}

// Edits the text of one of Andy's follow-ups
export async function updateReply(id: string, text: string): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof id !== "string" || !UUID.test(id)) return { error: "That reply doesn't exist." }
  text = String(text ?? "").trim()
  if (!text) return { error: "Write something." }
  if (text.length > MAX_TEXT) return TOO_LONG
  const rows = await sql`update content.tweet_reply set text = ${text} where reply_id = ${id} returning reply_id`
  if (rows.length === 0) return { error: "That reply doesn't exist." }
  revalidatePath(PAGE)
  return { ok: true }
}

// A follow-up from Andy under his own tweet, written by the poster, first in the thread like a
// self-reply on Twitter
export async function addFollowUp(tweetId: string, text: string): Promise<PostState> {
  if (!(await isPoster())) return { error: "You're not logged in to post." }
  if (typeof tweetId !== "string" || !UUID.test(tweetId)) return { error: "That tweet doesn't exist." }
  text = String(text ?? "").trim()
  if (!text) return { error: "Write something." }
  if (text.length > MAX_TEXT) return TOO_LONG

  // After his other follow-ups; likes a small share of the tweet's
  const [row] = await sql`
    insert into content.tweet_reply (tweet_id, parent_id, persona, text, likes, position, minutes_after)
    select t.tweet_id, null, ${ANDY_KEY}, ${text}, round(t.likes * (0.03 + random() * 0.12))::int,
           coalesce((select max(position) from content.tweet_reply where tweet_id = t.tweet_id and persona = ${ANDY_KEY}) + 1, -1000),
           ${followUpDelay()}
    from content.tweet t where t.tweet_id = ${tweetId} and t.deleted_at is null
    returning reply_id
  `
  if (!row) return { error: "That tweet doesn't exist." }
  revalidatePath(PAGE)
  return { ok: true }
}

// Deletes for good, with the replies to it
export async function deleteReply(id: string) {
  if (!(await isPoster())) throw new Error("Unauthorized")
  if (typeof id !== "string" || !UUID.test(id)) return
  await sql`delete from content.tweet_reply where reply_id = ${id}`
  revalidatePath(PAGE)
}

// The fields shared by posting and editing. A blank date means today; blank counts are made up to
// match the others (fillEngagement).
function readFields(formData: FormData) {
  const text = String(formData.get("text") ?? "").trim()
  if (text.length > MAX_TEXT) return TOO_LONG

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
