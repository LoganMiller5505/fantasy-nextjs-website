'use client'

import { useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

const FEED = "/andy-schefter"
const SEEN_FEED = "andy-schefter-feed-seen"

// On the feed: notes that this tab has been there, so a tweet's back arrow can go back to it
export function FeedSeen() {
  useEffect(() => sessionStorage.setItem(SEEN_FEED, "1"), [])
  return null
}

// A tweet's back arrow. Coming from the feed (the Posts or Replies tab, the only pages that link to
// tweets), it goes back in history, so the feed is where it was left, scrolled to the same place; a
// link to the feed would open it at the top. Opened some other way (a new tab, a shared link), it's a
// plain link to Posts.
export function BackToFeed() {
  const router = useRouter()
  return (
    <Link
      href={FEED}
      aria-label="Back to Andy Schefter"
      className="-m-2 rounded-full p-2 transition-colors hover:bg-muted"
      onClick={(event) => {
        if (window.history.length > 1 && sessionStorage.getItem(SEEN_FEED)) {
          event.preventDefault()
          router.back()
        }
      }}
    >
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  )
}
