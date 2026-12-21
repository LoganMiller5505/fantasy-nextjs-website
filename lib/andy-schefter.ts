// Tweets live in the database (content.tweet, see lib/tweets.ts) and are posted from /andy-schefter by
// whoever has TWEET_PASSWORD. This file holds the profile and the shared types.

export type TweetImage = { id: string, src: string, alt: string, width: number, height: number }
export type Tweet = {
  id: string
  date: string // "YYYY-MM-DD"
  text: string // newlines are kept; @mentions, #hashtags and links are tinted blue
  images?: TweetImage[] // up to 4
  poll?: Poll | null // never with images, as on Twitter
  replies: number
  retweets: number
  likes: number
  views: number
  // For one of Andy's replies (the Replies tab): the fan account's post it answers
  parent?: ParentPost | null
  // Andy's follow-ups under it, in order (tweet_reply rows with persona "andy"), for the feed
  followUps?: FollowUp[]
  // The model that wrote its fan replies ("" for a thread from before models were kept, null while
  // it has none ready), and the version of the writing, for posters
  replyModel?: string | null
  replyVersion?: number | null
  // Its fan replies are being written (or rewritten) right now
  replyWriting?: boolean
}

// One of Andy's follow-ups under his own tweet: written by the poster, never by the AI
export type FollowUp = { id: string; text: string; likes: number }

// A post from one of the fan accounts that Andy replied to (content.tweet_parent)
export type ParentPost = {
  persona: string // key into lib/personas.ts
  text: string
  date: string // "YYYY-MM-DD", on or before the reply's
  replies: number
  retweets: number
  likes: number
  views: number
}

// Where a tweet's AI fan replies stand (lib/replies.ts). 'none' for tweets from before replies existed.
export type ReplyStatus = 'none' | 'pending' | 'ready' | 'failed'

// One fan reply (content.tweet_reply). `replies` holds the replies to it, in time order.
export type Reply = {
  id: string
  persona: string // key into lib/personas.ts
  text: string
  likes: number
  // Liked by Andy (shown with his picture and a heart, as on Twitter)
  liked?: boolean
  // When it came, in minutes after the tweet
  minutesAfter: number
  // Its poll, if it has one: an engagement farmer's, or one the poster added
  poll?: Poll | null
  replies: Reply[]
}

// A poll on a tweet or reply: its options, each one's share of the votes (percent, adding up to 100),
// and how many voted. Made up when written, or set by the poster; it's always over ("Final results").
export type Poll = { options: string[]; shares: number[]; votes: number }

// Who a tweet or reply is shown as
export type Author = {
  name: string
  handle: string
  verified: boolean
  // An image, an emoji on a colored circle, or the default "no picture" silhouette
  avatar: { src: string } | { emoji: string; bg: string } | { silhouette: true; bg: string }
}

export const PROFILE = {
  name: 'Andy Schefter',
  handle: 'AndySchefter',
  avatar: '/andy-schefter/pfp.png',
  banner: '/andy-schefter/banner.jpg' as string | undefined, // shown at 3:1, cropped to fit
  bio: 'ESPLogaN Senior Fantasy Insider. The first to know Run It Up The Middle Enjoyers League news.',
  location: 'Auburn, AL',
  website: 'thehuddle.lmiller.io/andy-schefter',
  following: 12,
  followers: 10_000_000,
}

export const ANDY: Author = { name: PROFILE.name, handle: PROFILE.handle, verified: true, avatar: { src: PROFILE.avatar } }

export const statusPath = (id: string) => `/andy-schefter/status/${id}`

// The version of the fan-reply writing (lib/replies.ts), stored with each thread
// (content.tweet.reply_version). Raise it when the writing changes enough that older threads should
// be written again: "Upgrade with Flash" then redoes them too, even ones Flash wrote.
export const REPLY_VERSION = 2

// A model id as posters know it: "gemini-flash-lite-latest" → "Flash-Lite"
export const modelLabel = (model: string) =>
  model.replace(/^gemini-/, "").replace(/-latest$/, "").split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join("-")

// A seeded random number generator (FNV-1a into mulberry32): the same text, the same numbers
export function seeded(text: string) {
  let a = 0x811c9dc5
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 0x01000193) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Tweets only have a date, so each one's time of day is made up from its id, always the same:
// minutes after midnight, between 8:00 and 22:00
export const tweetMinutes = (tweetId: string) => 8 * 60 + Math.floor(seeded(`time:${tweetId}`)() * 14 * 60)

// When a reply came: the tweet's date and time plus `minutesAfter`, as a UTC instant (dates are
// shown exactly as written, in UTC)
export function replyMoment(tweetDate: string, tweetId: string, minutesAfter: number) {
  return new Date(Date.parse(`${tweetDate}T00:00Z`) + (tweetMinutes(tweetId) + minutesAfter) * 60_000)
}

// How long after his tweet Andy posts a follow-up, in minutes: 5 to 90
export const followUpDelay = () => 5 + Math.floor(Math.random() * 86)
