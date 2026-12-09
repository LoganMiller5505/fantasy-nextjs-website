import { ArrowDown, ArrowUp, Toilet } from "lucide-react"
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
// last week is last place.
// `projected`: seeds aren't final yet (clinching week), so week 15's pairings are if it ended today
export function Ladder({ ladder, projected, className }: { ladder: LadderData; projected?: boolean; className?: string }) {
  const weeks = ladder.weeks.filter((w) => w.status !== "later")
  return (
    <div className={cn("-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <div className="grid w-max gap-3" style={{ gridTemplateColumns: `3rem repeat(${weeks.length}, 14rem) 12rem` }}>
        <div />
        {weeks.map((w) => (
          <div key={w.week} className="text-xs font-semibold">
            Week {w.week}{" "}
            {w.status === "next" &&
              (projected ? <span className="font-normal text-muted-foreground">if it ended today</span> : <span className="font-normal text-(--highlight)">up next</span>)}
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
              <div key={i} className={cn("rounded-lg border bg-card text-sm", w.status === "next" && !projected && "border-(--highlight)")}>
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
            </div>
          ))}
        </div>
      </div>
      {ladder.lastPlace && (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <Toilet className="size-4" /> <span className="font-semibold">{ladder.lastPlace}</span> finished last
        </p>
      )}
    </div>
  )
}
