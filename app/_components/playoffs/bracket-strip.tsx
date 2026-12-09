import { cn } from "cn"
import type { PlayoffHome } from "@/lib/playoffs"
import { slotName } from "./util"

// The whole championship bracket in one compact row, for concepts that lead with something else
export function BracketStrip({ home, className }: { home: PlayoffHome; className?: string }) {
  return (
    <div className={cn("grid gap-3 rounded-lg border p-3 text-sm sm:grid-cols-3", className)}>
      {home.bracket.rounds.map((r, i) => (
        <div key={r.round} className={cn("space-y-1", r.status === "next" && home.phase.kind !== "clinching" && "text-(--highlight)")}>
          <div className="text-xs font-semibold">{["Round 1", "Semifinals", "Final"][i]}</div>
          {r.byes.map((b) => (
            <div key={b.manager} className="text-muted-foreground">
              {b.seed} {b.manager}, bye
            </div>
          ))}
          {r.games.map((g, j) => (
            <div key={j} className={cn(g.kind === "third" && "text-muted-foreground")}>
              <Name s={g.a} /> <span className="text-muted-foreground">v</span> <Name s={g.b} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function Name({ s }: { s: Parameters<typeof slotName>[0] }) {
  return (
    <span className={cn(s.won === false && "text-muted-foreground line-through", s.won && "font-semibold", !s.manager && "italic text-muted-foreground")}>
      {s.seed != null && <span className="tabular-nums text-muted-foreground">{s.seed} </span>}
      {slotName(s)}
    </span>
  )
}
