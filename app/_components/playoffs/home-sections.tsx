import { Suspense } from "react"
import Link from "next/link"
import { ChartColumn, ChartLine, Flame, Megaphone, NotebookPen } from "lucide-react"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { POWER_RANKINGS } from "@/lib/power-rankings"
import type { PlayoffStatus } from "@/lib/playoffs/status"
import { PowerRankingsFromUrl, PowerRankingsView } from "../power_rankings"
import { Video } from "../vimeo_video"

// The home page's everyday sections. The regular season leads with the welcome, then the section cards
// and power rankings. During the playoffs the power rankings follow the bracket, tagged with where each
// team stands, and the welcome and section links close the page as one block (AboutSite).

const sections = [
  { href: "/weekly-replays", title: "Weekly Replays", description: "Graphed playback for each matchup", icon: ChartLine },
  { href: "/andrews-recaps", title: "Andrew's Recaps", description: "Hand-written weekly summaries", icon: NotebookPen },
  { href: "/andy-schefter", title: "Andy Schefter", description: "Breaking news from the league's top insider", icon: Megaphone },
  { href: "/statistics", title: "Statistics", description: "All-time matchups and head-to-heads", icon: ChartColumn },
  { href: "/slander-gallery", title: "Slander Gallery", description: "A compilation of all league slander", icon: Flame },
]

// The video and welcome that lead the regular-season home page
export function Welcome() {
  return (
    <section className="grid items-center gap-6 lg:grid-cols-2">
      <Card className="bg-black py-0">
        <Video id="1229757405" title="Haters Guide" />
      </Card>
      <div className="space-y-3">
        <h1>Welcome to the Run It Up The Middle Enjoyers &ldquo;League Huddle&rdquo; Website!</h1>
        <p className="text-muted-foreground">This website serves as a collection of videos and information for the Run It Up The Middle Enjoyers Fantasy Football league.</p>
      </div>
    </section>
  )
}

export function SectionCards() {
  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {sections.map(({ href, title, description, icon: Icon }) => (
        <Link key={href} href={href} className="group rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Card className="h-full transition-colors group-hover:bg-muted/50">
            <CardHeader>
              <Icon className="mb-2 size-5 text-muted-foreground" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      ))}
    </section>
  )
}

// Prerendered with the latest week; ?week=N is applied on the client
export function Rankings({ status }: { status?: Record<string, PlayoffStatus> }) {
  return (
    <Suspense fallback={<PowerRankingsView weeks={POWER_RANKINGS} status={status} />}>
      <PowerRankingsFromUrl weeks={POWER_RANKINGS} status={status} />
    </Suspense>
  )
}

// The welcome and the section links in one block, to close the page during the playoffs (the nav
// already links every section, so they don't need a row of big cards here)
export function AboutSite() {
  return (
    <section className="grid gap-6 border-t pt-10 lg:grid-cols-2 lg:items-center">
      <Card className="bg-black py-0">
        <Video id="1229757405" title="Haters Guide" />
      </Card>
      <div className="space-y-5">
        <div className="space-y-3">
          <h2>Welcome to the Run It Up The Middle Enjoyers &ldquo;League Huddle&rdquo; Website!</h2>
          <p className="text-muted-foreground">This website serves as a collection of videos and information for the Run It Up The Middle Enjoyers Fantasy Football league.</p>
        </div>
        <ul className="grid gap-1 sm:grid-cols-2">
          {sections.map(({ href, title, description, icon: Icon }) => (
            // An odd one out on the last row sits centered under the two columns
            <li key={href} className="sm:last:odd:col-span-2 sm:last:odd:justify-self-center">
              <Link href={href} className="group flex gap-3 rounded-lg p-2 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block text-xs text-muted-foreground">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
