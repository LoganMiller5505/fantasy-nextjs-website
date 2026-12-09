import Link from "next/link"
import { FileText, Megaphone } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PROFILE } from "@/lib/andy-schefter"
import type { PlayoffHome } from "@/lib/playoffs"
import { TweetCard } from "@/app/andy-schefter/tweet-card"
import { BracketStrip } from "@/app/_components/playoffs/bracket-strip"
import { HomeExtras } from "@/app/_components/playoffs/home-extras"
import { phaseTitle } from "@/app/_components/playoffs/util"

// E: "Playoff Central". The league's own content, one tab per playoff week: Andrew's recap, the
// weekly replays and Andy Schefter's posts from that week, with the bracket as a strip on top.
export default function ConceptE({ home }: { home: PlayoffHome }) {
  const { title, detail } = phaseTitle(home)
  const currentWeek =
    home.phase.kind === "round" ? home.bracket.rounds[home.phase.round - 1].week : home.phase.kind === "champion" ? 17 : 14
  const tab = String(home.content.some((c) => c.week === currentWeek) ? currentWeek : (home.content[0]?.week ?? 14))
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Playoff Central</h1>
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{title}.</span> {detail}
          </p>
        </div>
        <BracketStrip home={home} />
      </section>

      <section className="space-y-4">
        {home.content.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">Content is only collected for the live season.</p>
        ) : (
          <Tabs defaultValue={tab}>
            <TabsList className="h-auto max-w-full flex-wrap">
              {home.content.map((c) => (
                <TabsTrigger key={c.week} value={String(c.week)}>
                  {c.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {home.content.map((c) => {
              const empty = !c.recap && c.replays.length === 0 && c.tweets.length === 0
              return (
                <TabsContent key={c.week} value={String(c.week)} className="space-y-8 pt-4">
                  {empty && <p className="text-sm text-muted-foreground">Coming after Week {c.week - 1}.</p>}

                  {c.tweets.length > 0 && (
                    <div className="space-y-3">
                      <h2 className="flex items-center gap-2">
                        <Megaphone className="size-5 text-muted-foreground" /> Andy Schefter
                      </h2>
                      <div className="max-w-2xl overflow-hidden rounded-lg border [&>article:last-child]:border-b-0">
                        {c.tweets.map((t) => (
                          <TweetCard key={t.id} tweet={t} profile={PROFILE} />
                        ))}
                      </div>
                    </div>
                  )}

                  {c.replays.length > 0 && (
                    <div className="space-y-3">
                      <h2>Week {c.week - 1} replays</h2>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {c.replays.map((v) => (
                          <figure key={v.src} className="space-y-1">
                            <video src={v.src} controls preload="none" className="aspect-video w-full rounded-lg bg-black" />
                            <figcaption className="text-sm text-muted-foreground">{v.title}</figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  )}

                  {c.recap && (
                    <Link href={c.recap.href} className="flex items-center gap-2 rounded-lg border p-4 hover:bg-muted/50">
                      <FileText className="size-5 text-muted-foreground" /> Andrew&apos;s recap of Week {c.week - 1}
                    </Link>
                  )}
                </TabsContent>
              )
            })}
          </Tabs>
        )}
      </section>

      <HomeExtras rankings={home.live} />
    </div>
  )
}
