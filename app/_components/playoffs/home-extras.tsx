import { Suspense } from "react"
import Link from "next/link"
import { ChartColumn, ChartLine, Flame, Megaphone, NotebookPen } from "lucide-react"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { POWER_RANKINGS } from "@/lib/power-rankings"
import { PowerRankingsFromUrl, PowerRankingsView } from "../power_rankings"
import { Video } from "../vimeo_video"

// The regular-season home page's sections, kept below the playoff content (a copy of app/page.tsx's
// body; the winning concept will replace that page). `rankings` false hides the power rankings,
// e.g. on a replayed season, where they'd be this season's.
const sections = [
  { href: "/weekly-replays", title: "Weekly Replays", description: "Graphed playback for each matchup", icon: ChartLine },
  { href: "/andrews-recaps", title: "Andrew's Recaps", description: "Hand-written weekly summaries", icon: NotebookPen },
  { href: "/andy-schefter", title: "Andy Schefter", description: "Breaking news from the league's top insider", icon: Megaphone },
  { href: "/statistics", title: "Statistics", description: "All-time matchups and head-to-heads", icon: ChartColumn },
  { href: "/slander-gallery", title: "Slander Gallery", description: "A compilation of all league slander", icon: Flame },
]

export function HomeExtras({ rankings = true }: { rankings?: boolean }) {
  return (
    <div className="space-y-10">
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

      {rankings && (
        <Suspense fallback={<PowerRankingsView weeks={POWER_RANKINGS} />}>
          <PowerRankingsFromUrl weeks={POWER_RANKINGS} />
        </Suspense>
      )}

      <section className="grid items-center gap-6 lg:grid-cols-2">
        <Card className="bg-black py-0">
          <Video id="1229757405" title="Haters Guide" />
        </Card>
        <div className="space-y-3">
          <h2>Welcome to the Run It Up The Middle Enjoyers &ldquo;League Huddle&rdquo; Website!</h2>
          <p className="text-muted-foreground">This website serves as a collection of videos and information for the Run It Up The Middle Enjoyers Fantasy Football league.</p>
        </div>
      </section>
    </div>
  )
}
