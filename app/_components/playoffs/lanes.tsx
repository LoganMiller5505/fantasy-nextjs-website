import { Trophy } from "lucide-react"
import { cn } from "cn"
import type { PlayoffHome } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"
import { fmt, oddsOf, recordOf } from "./util"

const COLUMNS = ["Round 1", "Semifinals", "Final"]

// What happened to one team in one round: a bye, a result, the game coming up, or nothing (out)
function cell(home: PlayoffHome, manager: string, round: number) {
  const r = home.bracket.rounds[round]
  if (r.byes.some((b) => b.manager === manager)) return { text: "Bye", tone: "muted" as const }
  for (const g of r.games) {
    const [me, them] = g.a.manager === manager ? [g.a, g.b] : g.b.manager === manager ? [g.b, g.a] : [null, null]
    if (!me || !them) continue
    const suffix = g.kind === "third" ? " (3rd)" : ""
    if (me.won == null) return { text: `vs ${them.manager ?? them.feed}${suffix}`, tone: "next" as const }
    return { text: `${me.won ? "W" : "L"} ${fmt(me.points)}-${fmt(them.points)}${suffix}`, tone: me.won ? ("win" as const) : ("loss" as const) }
  }
  return null
}

// The six playoff teams as lanes from their seed to the title. A team that's out greys out with
// the round it went out in.
export function Lanes({ home }: { home: PlayoffHome }) {
  const teams = home.seeds.slice(0, 6)
  return (
    <div className="divide-y rounded-xl border">
      <div className="hidden grid-cols-[minmax(10rem,1.3fr)_repeat(3,1fr)_5rem] gap-3 px-4 py-2 text-xs font-semibold text-muted-foreground sm:grid">
        <div>Seed</div>
        {COLUMNS.map((c) => (
          <div key={c}>{c}</div>
        ))}
        <div />
      </div>
      {teams.map((t) => {
        const out = home.bracket.outIn[t.manager]
        const champ = home.bracket.champion === t.manager
        const odds = oddsOf(home, t.manager)
        return (
          <div key={t.manager} className={cn("relative grid gap-2 px-4 py-3 sm:grid-cols-[minmax(10rem,1.3fr)_repeat(3,1fr)_5rem] sm:items-center sm:gap-3", out && "bg-muted/40")}>
            <TeamChip
              manager={t.manager}
              seed={t.seed}
              size="md"
              muted={!!out}
              sub={odds ? `${recordOf(home, t.manager)}, ${odds.status === "clinched" ? "clinched" : `${odds.playoffs}% to make it`}` : recordOf(home, t.manager)}
            />
            {COLUMNS.map((name, i) => {
              const c = cell(home, t.manager, i)
              return (
                <div key={name} className="flex items-baseline gap-2 text-sm sm:block">
                  <span className="w-20 text-xs text-muted-foreground sm:hidden">{name}</span>
                  {c ? (
                    <span
                      className={cn(
                        "tabular-nums",
                        c.tone === "win" && "font-semibold",
                        c.tone === "loss" && "text-muted-foreground",
                        c.tone === "next" && "text-(--highlight)",
                        c.tone === "muted" && "text-muted-foreground"
                      )}
                    >
                      {c.text}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{out && out <= i ? "" : "-"}</span>
                  )}
                </div>
              )
            })}
            <div className="flex items-center sm:justify-center">
              {champ && <Trophy className="size-5 text-(--highlight)" aria-label="Champion" />}
              {out && !champ && (
                <span className="whitespace-nowrap rounded border px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-muted-foreground">
                  {out === 3 ? "Runner-up" : `Out R${out}`}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
