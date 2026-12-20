import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import type { SeasonStory } from "@/lib/playoffs/story"
import { TeamChip } from "./team-chip"

// The finished season's awards from ESPN, after the final standings. Each card opens the stats tab it
// comes from, on that season.
export function SeasonInReview({ story, year }: { story: SeasonStory; year: number }) {
  if (!story.awards.length) return null
  return (
    <section className="space-y-3">
      <h2>Season in review</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {story.awards.map((a) => (
          <Link key={a.title} href={a.href} className="group rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Card className="h-full transition-colors group-hover:bg-muted/50">
              <CardContent className="space-y-2">
                <div className="text-xs text-muted-foreground">{a.title}</div>
                <div className="font-semibold">{a.headline}</div>
                <TeamChip manager={a.manager} sub={a.detail} />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">From ESPN&apos;s {year} data. Click an award for the full stats.</p>
    </section>
  )
}
