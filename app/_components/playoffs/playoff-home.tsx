import type { PlayoffHome } from "@/lib/playoffs"
import type { LiveRound } from "@/lib/playoffs/live"
import type { SeasonStory } from "@/lib/playoffs/story"
import { BracketTree } from "./bracket-tree"
import { FinalStandings } from "./final-standings"
import { Rankings } from "./home-sections"
import { KnockedOut } from "./knocked-out"
import { LosersBracket } from "./ladder"
import { SeasonInReview } from "./season-in-review"
import { SeasonEndCard } from "./season-end"
import { TaleOfTheTape } from "./tale-of-the-tape"
import { TeamChip } from "./team-chip"

// The home page once the playoffs begin. Once the season is over it opens with the champion's and last
// place's cards and the final standings. Then the bracket, where clicking a game opens its tale of the
// tape, who's been knocked out, the loser's bracket (its games open the same way) and the past champions.
// Then the power rankings, each card tagged with where its team stands. Power rankings show for the
// live season only unless `rankings` says otherwise (a replayed season would get this season's).
// `live` is the round being played, from ESPN (null when there isn't one, or ESPN can't be read).
// `story` is the finished season's awards and each team's season on ESPN.
export function PlayoffHomePage({
  home,
  rankings = home.live,
  live = null,
  story = null,
}: {
  home: PlayoffHome
  rankings?: boolean
  live?: LiveRound | null
  story?: SeasonStory | null
}) {
  const champion = home.bracket.champion
  // This season's champion joins the list once the season is final, not when the title game is decided
  const past = Object.entries({ ...home.champions, ...(champion && home.standings ? { [home.year]: champion } : {}) }).sort(
    ([a], [b]) => Number(b) - Number(a)
  )

  const bracket = (
    <div className="space-y-2">
      <BracketTree home={home} live={live} details={(g, lg) => <TaleOfTheTape game={g} home={home} live={lg} />} />
      <p className="text-xs text-muted-foreground">Click a matchup for more info.</p>
    </div>
  )

  return (
    <div className="space-y-12">
      <section className="space-y-5">
        <h1 className="text-3xl font-semibold tracking-tight">{home.year} Playoffs</h1>
        {home.standings && champion && <SeasonEndCard end={home.ends[champion]} kind="champion" year={home.year} espn={story?.byTeam[champion]} />}
        {home.standings && home.ladder.lastPlace && <SeasonEndCard end={home.ends[home.ladder.lastPlace]} kind="last" year={home.year} espn={story?.byTeam[home.ladder.lastPlace]} />}
        {!home.standings && bracket}
      </section>

      {/* Once the season is over, the final standings come first and the bracket follows under its own heading */}
      {home.standings && (
        <>
          <FinalStandings home={home} story={story} />
          {story && <SeasonInReview story={story} year={home.year} />}
          <section className="space-y-3">
            <h2>Bracket</h2>
            {bracket}
          </section>
        </>
      )}

      <KnockedOut home={home} />

      <LosersBracket ladder={home.ladder} live={live} details={(g, lg) => <TaleOfTheTape game={g} home={home} live={lg} />} />

      {past.length > 0 && (
        <section className="space-y-3">
          <h2>Past champions</h2>
          <div className="flex flex-wrap gap-4">
            {past.map(([year, m]) => (
              <TeamChip key={year} manager={m} size="md" sub={year} />
            ))}
          </div>
        </section>
      )}

      {rankings && <Rankings status={home.status} />}

    </div>
  )
}
