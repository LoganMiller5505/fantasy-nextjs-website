import { Toilet, Trophy } from "lucide-react"
import { cn } from "cn"
import type { Matchup, PlayoffHome } from "@/lib/playoffs"
import { headToHead } from "@/lib/playoffs/context"
import { TeamChip } from "./team-chip"
import { fmt, recordOf, seedOf } from "./util"

// Pieces of the "stakes" concept (D), also used by "Week by Week" (F)

// Two teams side by side with their numbers between them
export function TaleOfTheTape({ game, home }: { game: Matchup; home: PlayoffHome }) {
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
    [recordOf(home, a) ?? "-", "Record", recordOf(home, b) ?? "-"],
    [ppg(a), "Points per game", ppg(b)],
    [String(h.allTime[0]), "All-time wins vs each other", String(h.allTime[1])],
    [String(titles(a)), "Titles", String(titles(b))],
  ]
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-4 gap-y-2">
      <TeamChip manager={a} size="md" />
      <span />
      <TeamChip manager={b} size="md" className="justify-self-end [&>span:last-child]:text-right" />
      {rows.map(([l, label, r]) => (
        <div key={label} className="contents text-sm">
          <span className="text-lg font-semibold tabular-nums">{l}</span>
          <span className="text-center text-xs text-zinc-400">{label}</span>
          <span className="text-right text-lg font-semibold tabular-nums">{r}</span>
        </div>
      ))}
    </div>
  )
}

// The title game and the last-place game, side by side
export function FinalFaceoffs({ home, className }: { home: PlayoffHome; className?: string }) {
  const title = home.bracket.rounds[2].games.find((g) => g.kind === "title")!
  const bottom = home.ladder.weeks[2]?.games[2]
  const box = (icon: React.ReactNode, label: string, game: Matchup | undefined) => (
    <div className="space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        {label}
      </div>
      {game ? (
        [game.a, game.b].map((s, i) => (
          <div key={i} className={cn("flex items-center justify-between gap-2", s.won === false && "opacity-50", s.won && "font-semibold")}>
            {s.manager ? <TeamChip manager={s.manager} seed={s.seed} size="md" /> : <span className="italic text-muted-foreground">{s.feed}</span>}
            {s.points != null && <span className="text-xl tabular-nums">{fmt(s.points)}</span>}
          </div>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">Set after Week {(home.ladder.weeks[1]?.week ?? 16)}</p>
      )}
    </div>
  )
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", className)}>
      {box(<Trophy className="size-4 text-(--highlight)" />, "For the title", title)}
      {box(<Toilet className="size-4" />, "To stay out of last place", bottom)}
    </div>
  )
}

// The champion's run: each bracket game they played, ending with the title
export function Coronation({ home }: { home: PlayoffHome }) {
  const champ = home.bracket.champion
  if (!champ) return null
  const games = home.bracket.rounds.flatMap((r, i) =>
    r.games
      .filter((g) => g.kind !== "third" && (g.a.manager === champ || g.b.manager === champ))
      .map((g) => ({ round: ["Round 1", "Semifinals", "Final"][i], me: g.a.manager === champ ? g.a : g.b, them: g.a.manager === champ ? g.b : g.a }))
  )
  const bye = home.bracket.rounds[0].byes.some((b) => b.manager === champ)
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">
        {champ} wins the {home.year} title
      </h1>
      <div className="flex items-center gap-4">
        <Trophy className="size-10 shrink-0 text-(--highlight)" />
        <TeamChip manager={champ} seed={seedOf(home, champ)?.seed} size="lg" sub={`${home.year} champion`} />
      </div>
      <ol className="grid gap-2 text-sm sm:grid-cols-3">
        {bye && <li className="rounded-lg border px-3 py-2"><div className="text-xs opacity-70">Round 1</div>Bye</li>}
        {games.map((g) => (
          <li key={g.round} className="rounded-lg border px-3 py-2">
            <div className="text-xs opacity-70">{g.round}</div>
            Beat {g.them.manager} <span className="tabular-nums">{fmt(g.me.points)}-{fmt(g.them.points)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
