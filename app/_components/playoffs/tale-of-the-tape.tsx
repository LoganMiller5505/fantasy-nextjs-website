import type { Matchup, PlayoffHome } from "@/lib/playoffs"
import { headToHead } from "@/lib/playoffs/context"
import type { LiveGame } from "@/lib/playoffs/live"
import { LiveLineups } from "./live-lineups"
import { TeamChip } from "./team-chip"
import { recordOf, seedOf } from "./util"

// Two teams side by side with their numbers between them, shown when a bracket game is clicked. While
// the game is being played (`live`), both lineups follow.
export function TaleOfTheTape({ game, home, live }: { game: Matchup; home: PlayoffHome; live?: LiveGame }) {
  const [a, b] = [game.a.manager, game.b.manager]
  if (!a || !b) return null
  const h = headToHead(home.sides, a, b, home.year)
  const ppg = (m: string) => {
    const s = seedOf(home, m)
    return s && s.wins + s.losses ? (s.pf / (s.wins + s.losses)).toFixed(1) : "-"
  }
  const titles = (m: string) => Object.values(home.champions).filter((c) => c === m).length
  const rows: [string, string, string][] = [
    [String(game.a.seed ?? "-"), "Seed", String(game.b.seed ?? "-")],
    [recordOf(home, a) ?? "-", "Regular Season Record", recordOf(home, b) ?? "-"],
    [ppg(a), "Regular Season PPG", ppg(b)],
    [String(h.allTime[0]), "All-time wins vs each other", String(h.allTime[1])],
    [String(home.appearances[a] ?? 0), "Playoff appearances", String(home.appearances[b] ?? 0)],
    [String(titles(a)), "Titles", String(titles(b))],
  ]
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2">
        <div className="col-span-3 grid grid-cols-2 gap-3 pb-1">
          <TeamChip manager={a} size="md" />
          <TeamChip manager={b} size="md" className="flex-row-reverse justify-self-end text-right" />
        </div>
        {rows.map(([l, label, r]) => (
          <div key={label} className="contents">
            <span className="text-base font-semibold tabular-nums">{l}</span>
            <span className="max-w-[11ch] text-center text-xs leading-tight text-muted-foreground">{label}</span>
            <span className="text-right text-base font-semibold tabular-nums">{r}</span>
          </div>
        ))}
      </div>
      {live && <LiveLineups game={live} order={[a, b]} />}
    </div>
  )
}
