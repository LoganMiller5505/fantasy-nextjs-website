import { ArrowDown, ArrowUp, ShieldCheck, Toilet } from "lucide-react"
import { cn } from "cn"
import type { Ladder as LadderData, Rung, Slot } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"
import { fmt } from "./util"

const place = (position: number) => `${position + 6}th`

function Move({ move }: { move: Rung["move"] }) {
  if (move === "up") return <ArrowUp className="size-3.5 text-green-600 dark:text-green-400" aria-label="Moved up" />
  if (move === "down") return <ArrowDown className="size-3.5 text-red-600 dark:text-red-400" aria-label="Moved down" />
  return <span className="size-3.5" />
}

function SafeBadge() {
  return (
    <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-full bg-green-600/10 px-1.5 py-0.5 text-[0.7rem] font-medium text-green-700 dark:text-green-400">
      <ShieldCheck className="size-3" aria-hidden /> Safe
    </span>
  )
}

function Cell({ slot, rung }: { slot: Slot; rung: Rung }) {
  return (
    <div className={cn("flex items-center justify-between gap-2 px-2 py-1.5", slot.won && "font-semibold", slot.won === false && "text-muted-foreground")}>
      <span className="flex min-w-0 items-center gap-1">
        <Move move={rung.move} />
        <TeamChip manager={rung.manager} seed={rung.seed} />
      </span>
      {slot.points != null && <span className="tabular-nums text-xs">{fmt(slot.points)}</span>}
    </div>
  )
}

// The toilet bowl as a ladder: each week's six rungs in the order they went in, paired 1 v 2, 3 v 4,
// 5 v 6, then where everyone stands now. Winners climb, losers slide, and the bottom rung after the
// last week is last place. Teams that can no longer finish last are marked safe as that gets settled.
export function Ladder({ ladder, className }: { ladder: LadderData; className?: string }) {
  const weeks = ladder.weeks.filter((w) => w.status !== "later")
  const safe = new Set(ladder.lastPlace ? [] : ladder.safe)
  const lastWeek = ladder.weeks.at(-1)
  const bottom = lastWeek?.status === "next" ? lastWeek.games[2] : null
  return (
    <div className={cn("-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <div className="grid w-max gap-3" style={{ gridTemplateColumns: `3rem repeat(${weeks.length}, 14rem) 12rem` }}>
        <div />
        {weeks.map((w) => (
          <div key={w.week} className="text-xs font-semibold">
            Week {w.week}{" "}
            {w.status === "next" && <span className="font-normal text-(--highlight)">up next</span>}
          </div>
        ))}
        <div className="text-xs font-semibold">{ladder.lastPlace ? "Final" : "Standing"}</div>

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
            {w.games.map((g, i) => (
              <div key={i} className={cn("rounded-lg border bg-card text-sm", w.status === "next" && "border-(--highlight)")}>
                {g === bottom && <div className="border-b px-2 py-0.5 text-[0.7rem] text-muted-foreground">Loser finishes last</div>}
                <Cell slot={g.a} rung={w.order[i * 2]} />
                <Cell slot={g.b} rung={w.order[i * 2 + 1]} />
              </div>
            ))}
          </div>
        ))}
        <div className="grid grid-rows-6 text-sm">
          {ladder.standing.map((r) => (
            <div key={r.manager} className={cn("flex items-center gap-1", r.position === 6 && ladder.lastPlace && "font-semibold")}>
              <Move move={r.move} />
              <TeamChip manager={r.manager} sub={`${r.wins}-${r.losses} in the bowl`} />
              {safe.has(r.manager) && <SafeBadge />}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm">
        {ladder.lastPlace ? null : bottom ? (
          <>
            <ShieldCheck className="size-4 text-green-600 dark:text-green-400" />
            {ladder.safe.length} teams are safe. {bottom.a.manager} and {bottom.b.manager} play for last place in Week {lastWeek!.week}.
          </>
        ) : ladder.safe.length ? (
          <>
            <ShieldCheck className="size-4 text-green-600 dark:text-green-400" />
            {ladder.safe.join(" and ")} {ladder.safe.length === 1 ? "is" : "are"} safe from last place. Everyone else can still finish last.
          </>
        ) : (
          <span className="text-muted-foreground">Nobody is safe from last place yet.</span>
        )}
      </p>
    </div>
  )
}

// The toilet bowl with its heading, as it sits under the bracket. Once it's settled, last place gets a
// banner to match the champion's.
export function ToiletBowl({ ladder, year }: { ladder: LadderData; year: number }) {
  const last = ladder.standing.find((r) => r.manager === ladder.lastPlace)
  return (
    <section className="space-y-3">
      <div>
        <h2>Toilet Bowl</h2>
        <p className="text-sm text-muted-foreground">
          Win and move up, lose and slide down. The bottom rung after Week {ladder.weeks.at(-1)?.week} is last place.
        </p>
      </div>
      {last && (
        <div className="flex items-center gap-4 rounded-xl border border-red-600/50 p-4 dark:border-red-400/50">
          <Toilet className="size-8 shrink-0 text-red-600 dark:text-red-400" aria-hidden />
          <TeamChip manager={last.manager} size="lg" sub={`${year} last place, ${last.wins}-${last.losses} in the bowl`} />
        </div>
      )}
      <Ladder ladder={ladder} />
    </section>
  )
}
