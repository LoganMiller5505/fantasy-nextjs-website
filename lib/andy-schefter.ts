// Tweets live in the database (content.tweet, see lib/tweets.ts) and are posted from /andy-schefter by
// any editor (EDITOR_PASSWORD, see /editor). This file holds the profile and the shared types.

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
  // Andy's follow-ups under it, in order (tweet_reply rows with persona "andy")
  followUps?: FollowUp[]
}

// One of Andy's follow-ups under his own tweet, written by the poster
export type FollowUp = { id: string; text: string; likes: number }

// A poll on a tweet: its options, each one's share of the votes (percent, adding up to 100), and how
// many voted. Set by the poster; it's always over ("Final results").
export type Poll = { options: string[]; shares: number[]; votes: number }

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

// The length the tweet and follow-up forms count up to (x/1000). Only a guide; the real cap is 25,000.
export const TEXT_GUIDE = 1000

// How long after his tweet Andy posts a follow-up, in minutes: 5 to 90
export const followUpDelay = () => 5 + Math.floor(Math.random() * 86)
