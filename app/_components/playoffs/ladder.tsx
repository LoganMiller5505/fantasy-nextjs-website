import { ArrowDown, ArrowUp, ShieldCheck, Toilet } from "lucide-react"
import { cn } from "cn"
import type { Ladder as LadderData, Matchup, Rung, Slot } from "@/lib/playoffs"
import { winPct, type LiveGame, type LiveRound, type LiveTeam } from "@/lib/playoffs/live"
import { LIVE_POPOVER, liveFor, liveTeam } from "./live-lineups"
import { MatchupDetails } from "./matchup-details"
import { ScrollToCurrent } from "./scroll-to-current"
import { TeamChip } from "./team-chip"
import { fmt } from "./util"

const place = (position: number) => `${position + 6}th`

// A rung's arrow. `space` keeps an arrow's width when it didn't move, so a column's names line up; a
// column where nobody has moved yet (the first week) leaves it out.
function Move({ move, space }: { move: Rung["move"]; space: boolean }) {
  if (move === "up") return <ArrowUp className="size-3.5 text-green-600 dark:text-green-400" aria-label="Moved up" />
  if (move === "down") return <ArrowDown className="size-3.5 text-red-600 dark:text-red-400" aria-label="Moved down" />
  return space ? <span className="size-3.5 shrink-0" /> : null
}

function SafeBadge() {
  return (
    <span className="ml-1 inline-flex shrink-0 items-center gap-0.5 rounded-full bg-green-600/10 px-1.5 py-0.5 text-[0.7rem] font-medium text-green-700 dark:text-green-400">
      <ShieldCheck className="size-3" aria-hidden /> Safe
    </span>
  )
}

// A rung's team, or where it will come from while its game this week isn't settled. A feed is laid out
// like a team chip, with an empty logo-sized circle, so its text lines up with the names around it.
// With `sub` (the standing, where a team's record goes under its name) a feed takes two lines the same
// way: the game ("Matt v Dillon"), then which side of it ("winner").
function RungName({ rung, sub }: { rung: Rung; sub?: string }) {
  if (rung.manager) return <TeamChip manager={rung.manager} seed={sub ? undefined : rung.seed} sub={sub} />
  const feed = rung.feed ?? "TBD"
  const [side, game] = feed.includes(" of ") ? feed.split(" of ") : [null, feed]
  return (
    <span className="flex min-w-0 items-center gap-2 text-muted-foreground" title={feed}>
      <span className="size-6 shrink-0 rounded-full border border-dashed border-muted-foreground/40" aria-hidden />
      {sub && side ? (
        <span className="min-w-0">
          <span className="block truncate italic">{game}</span>
          <span className="block truncate text-xs">{side.toLowerCase()}</span>
        </span>
      ) : (
        <span className="truncate italic">{feed}</span>
      )}
    </span>
  )
}

// One team's rung in a week's game, with its score once played, or so far while it's being played,
// with its projection and ESPN's chance of it winning ("Decided" once its result is settled)
function Cell({ slot, rung, live, decided, arrows }: { slot: Slot; rung: Rung; live?: LiveTeam; decided: boolean; arrows: boolean }) {
  return (
    <div className={cn("flex flex-1 items-center justify-between gap-2 px-2 py-1.5", slot.won && "font-semibold", slot.won === false && "text-muted-foreground")}>
      <span className="flex min-w-0 items-center gap-1">
        <Move move={rung.move} space={arrows} />
        <RungName rung={rung} />
      </span>
      {slot.points != null ? (
        <span className="tabular-nums text-xs">{fmt(slot.points)}</span>
      ) : (
        live && (
          <span className="text-right text-xs tabular-nums">
            <span className="block">{fmt(live.points)}</span>
            <span className="block whitespace-nowrap text-muted-foreground">
              {[live.projected != null && `proj ${fmt(live.projected)}`, decided ? "Decided" : winPct(live)].filter(Boolean).join(" · ")}
            </span>
          </span>
        )
      )}
    </div>
  )
}

// The loser's bracket as a ladder: each week's six rungs in the order they went in, paired 1 v 2, 3 v 4,
// 5 v 6, then where everyone stands now. Winners climb, losers slide, and the bottom rung after the
// last week is last place. Teams that can no longer finish last are marked safe as that gets settled.
// A game decided before ESPN's final moves its teams on at once, so the next week and the standing can
// be partly known, with feeds for the places still open.
// With `details`, a game opens them on click (the tale of the tape, as in the bracket). `live` fills in
// the week being played with ESPN's scores so far.
export function Ladder({
  ladder,
  details,
  live,
  className,
}: {
  ladder: LadderData
  details?: (game: Matchup, live?: LiveGame) => React.ReactNode
  live?: LiveRound | null
  className?: string
}) {
  const weeks = ladder.weeks.filter((w) => w.status !== "later" || w.games.length)
  const safe = new Set(ladder.lastPlace ? [] : ladder.safe)
  const lastWeek = ladder.weeks.at(-1)
  const over = lastWeek?.status === "played"
  const bottom = lastWeek && !over && lastWeek.games[2]?.a.manager && lastWeek.games[2]?.b.manager ? lastWeek.games[2] : null
  return (
    <div className={className}>
      <ScrollToCurrent className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="grid w-max gap-3" style={{ gridTemplateColumns: `3rem repeat(${weeks.length}, 14rem) 12rem` }}>
          <div />
          {weeks.map((w) => (
            <div key={w.week} data-current={w.status === "next" || undefined} className={cn("text-xs font-semibold", w.status === "next" && "text-(--highlight)")}>
              Week {w.week}
            </div>
          ))}
          <div className="text-xs font-semibold">{over ? "Final" : "Standing"}</div>

          <div className="grid grid-rows-6 text-xs text-muted-foreground">
            {[1, 2, 3, 4, 5, 6].map((p) => (
              <div key={p} className="flex items-center gap-1">
                {p === 6 && <Toilet className="size-3.5" aria-label="Last place" />}
                {place(p)}
              </div>
            ))}
          </div>
          {weeks.map((w) => (
            <div key={w.week} className="grid grid-rows-3 gap-1.5">
              {w.games.map((g, i) => {
                const lg = w.status === "next" ? liveFor(live, g) : undefined
                const card = (
                  <div className={cn("flex h-full flex-col rounded-lg border bg-card text-sm", w.status === "next" && "border-(--highlight)")}>
                    <Cell slot={g.a} rung={w.order[i * 2]} live={liveTeam(lg, g.a.manager)} decided={!!lg?.winner} arrows={w.order.some((r) => r.move)} />
                    <Cell slot={g.b} rung={w.order[i * 2 + 1]} live={liveTeam(lg, g.b.manager)} decided={!!lg?.winner} arrows={w.order.some((r) => r.move)} />
                  </div>
                )
                return details && g.a.manager && g.b.manager ? (
                  <MatchupDetails key={i} label={`${g.a.manager} vs ${g.b.manager}: tale of the tape`} details={details(g, lg)}
                    contentClassName={lg ? LIVE_POPOVER : undefined}
                  >
                    {card}
                  </MatchupDetails>
                ) : (
                  <div key={i}>{card}</div>
                )
              })}
            </div>
          ))}
          <div className="grid grid-rows-6 text-sm">
            {ladder.standing.map((r) => (
              <div key={r.manager ?? `open-${r.position}`} className={cn("flex min-w-0 items-center gap-1", r.position === 6 && ladder.lastPlace && "font-semibold")}>
                <Move move={r.move} space={ladder.standing.some((x) => x.move)} />
                <RungName rung={r} sub={`${r.wins}-${r.losses}`} />
                {r.manager && safe.has(r.manager) && <SafeBadge />}
              </div>
            ))}
          </div>
        </div>
      </ScrollToCurrent>
      <p className="mt-3 flex items-start gap-2 text-sm">
        {ladder.lastPlace ? (
          over ? null : (
            <>
              <Toilet className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {ladder.lastPlace} has clinched last place.
            </>
          )
        ) : bottom ? (
          <>
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400" />
            {ladder.safe.length} teams are safe. {bottom.a.manager} and {bottom.b.manager} meet in the Toilet Bowl in Week {lastWeek!.week}.
          </>
        ) : ladder.safe.length ? (
          <>
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-green-600 dark:text-green-400" />
            {ladder.safe.join(" and ")} {ladder.safe.length === 1 ? "is" : "are"} safe from last place. Everyone else can still finish last.
          </>
        ) : (
          <span className="text-muted-foreground">Nobody is safe from last place yet.</span>
        )}
      </p>
    </div>
  )
}

// The loser's bracket with its heading, as it sits under the bracket. Last place's card sits up top with
// the champion's (season-end.tsx).
export function LosersBracket({
  ladder,
  details,
  live,
}: {
  ladder: LadderData
  details?: (game: Matchup, live?: LiveGame) => React.ReactNode
  live?: LiveRound | null
}) {
  return (
    <section className="space-y-3">
      <h2>{"Loser's Bracket"}</h2>
      <Ladder ladder={ladder} details={details} live={live} />
      {details && <p className="text-xs text-muted-foreground">Click a matchup for more info.</p>}
    </section>
  )
}
