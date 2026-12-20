import Link from "next/link"
import { cn } from "cn"
import { getPlayoffHome, playoffSeasons } from "@/lib/playoffs"
import { getLiveRound, getSeasonStory } from "@/lib/playoffs/espn"
import { matchLive } from "@/lib/playoffs/live"
import { parsePreviewParams } from "@/lib/playoffs/phase"
import { PlayoffHomePage } from "@/app/_components/playoffs/playoff-home"
import { phaseTitle, soft } from "@/app/_components/playoffs/util"

// The home page's playoff view, live or replayed on 2025 week by week, so it can be checked before the
// playoffs reach the home page. Not linked from the site.
const PHASES = [
  { label: "Live", query: "" },
  { label: "2025 Round 1", query: "?year=2025&asOf=14" },
  { label: "2025 Semis", query: "?year=2025&asOf=15" },
  { label: "2025 Final", query: "?year=2025&asOf=16" },
  { label: "2025 Champion", query: "?year=2025&asOf=17" },
]

export default async function PlayoffPreview(props: PageProps<"/playoff-preview">) {
  const { year, asOf } = parsePreviewParams(await props.searchParams, await playoffSeasons())
  const home = await getPlayoffHome({ year, asOf })
  // Live scores only for the live season: a replay is a finished week. The story is any finished season's.
  const [live, story] = await Promise.all([
    home.live ? soft("live scores", () => getLiveRound(home.year)) : null,
    home.standings ? soft("season story", () => getSeasonStory(home.year)) : null,
  ])
  const query = home.live ? "" : `?year=${home.year}${home.asOf != null ? `&asOf=${home.asOf}` : ""}`
  const pill = (active: boolean) =>
    cn("whitespace-nowrap rounded-md px-2 py-1 text-xs", active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")
  return (
    <>
      <div className="mb-8 space-y-2 rounded-lg border border-dashed p-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="mr-1 whitespace-nowrap px-1 text-xs font-semibold">Playoff preview</span>
          {PHASES.map((p) => (
            <Link key={p.label} href={`/playoff-preview${p.query}`} className={pill(p.query === query)}>
              {p.label}
            </Link>
          ))}
        </div>
        {!home.live && (
          <p className="px-1 text-xs text-muted-foreground">2025 sample: there were no power rankings that year, so this season&apos;s are shown to preview the layout.</p>
        )}
      </div>
      {home.phase.kind === "regular" ? (
        <div className="space-y-1 rounded-lg border p-6">
          <h1 className="text-xl font-semibold">{home.year} {phaseTitle(home).title.toLowerCase()}</h1>
          <p className="text-muted-foreground">{phaseTitle(home).detail}. Until then the home page stays as it is. Pick a 2025 view above to see the playoff page.</p>
        </div>
      ) : (
        <PlayoffHomePage home={home} rankings live={live && matchLive(home.bracket, home.ladder, live)} story={story} />
      )}
    </>
  )
}
