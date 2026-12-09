import "server-only"
import fs from "node:fs"
import path from "node:path"
import type { Tweet } from "@/lib/andy-schefter"
import { getTweets } from "@/lib/tweets"
import { getReplayWeeks, type ReplayVideo } from "@/lib/weekly-replays"

// The league's own content, grouped by playoff week for the "Playoff Central" concept. The week of
// play W gets what came out about week W - 1 (its replays and Andrew's recap) and the Andy Schefter
// posts dated Tuesday through Monday of week W.

export type RoundContent = {
  week: number
  label: string
  recap: { slug: string; href: string } | null
  replays: ReplayVideo[]
  tweets: Tweet[]
}

// Weeks carry no dates in the data. Each season's week-14 Tuesday anchors the playoff weeks; a season
// missing here gets no content.
const WEEK_14_TUESDAY: Record<number, string> = { 2026: "2026-12-08" }
const LABELS: Record<number, string> = { 14: "Clinching week", 15: "Round 1", 16: "Semifinals", 17: "Final" }

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Recap folders are named by the weeks they cover: "8-9" covers weeks 8 and 9
function recapFor(week: number) {
  const dir = path.join(process.cwd(), "public", "andrew-recaps")
  if (!fs.existsSync(dir)) return null
  const slug = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d+(-\d+)?$/.test(d.name))
    .map((d) => d.name)
    .find((name) => {
      const [from, to = from] = name.split("-").map(Number)
      return week >= from && week <= to
    })
  return slug ? { slug, href: `/andrews-recaps#week-${slug}` } : null
}

export async function getPlayoffContent(year: number): Promise<RoundContent[]> {
  const anchor = WEEK_14_TUESDAY[year]
  if (!anchor) return []
  const [tweets, replays] = [await getTweets(), getReplayWeeks()]
  return [14, 15, 16, 17].map((week) => {
    const from = addDays(anchor, (week - 14) * 7)
    const to = addDays(from, 6)
    return {
      week,
      label: LABELS[week],
      recap: recapFor(week - 1),
      replays: replays.find((r) => Number(r.week) === week - 1)?.videos ?? [],
      tweets: tweets.filter((t) => t.date >= from && t.date <= to),
    }
  })
}
