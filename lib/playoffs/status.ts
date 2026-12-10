import type { Bracket, Ladder, Seed } from "./types"

// Where each team stands in the playoffs, in a few words, for tagging other parts of the home page
// (the power rankings) with it
export type PlayoffStatus = { label: string; tone: "champion" | "alive" | "out" | "safe" | "bowl" | "last" }

export function playoffStatus(seeds: Seed[], bracket: Bracket, ladder: Ladder): Record<string, PlayoffStatus> {
  const out: Record<string, PlayoffStatus> = {}
  for (const { manager: m } of seeds.slice(0, 6)) {
    const round = bracket.outIn[m]
    out[m] =
      m === bracket.champion
        ? { label: "Champion", tone: "champion" }
        : m === bracket.runnerUp
          ? { label: "Runner-up", tone: "out" }
          : m === bracket.third
            ? { label: "3rd place", tone: "out" }
            : round
              ? { label: round === 1 ? "Out in Round 1" : "Out in the semis", tone: "out" }
              : { label: "Still alive", tone: "alive" }
  }
  // Seeds 7-12 are the loser's bracket. The toilet bowl is only its last-week bottom game, whose loser
  // finishes last; until that's set, anyone who could still end up in it is on toilet bowl watch.
  const lastWeek = ladder.weeks.at(-1)
  const bowl = lastWeek?.status === "next" ? [lastWeek.games[2].a.manager, lastWeek.games[2].b.manager] : []
  for (const { manager: m } of seeds.slice(6, 12)) {
    out[m] =
      m === ladder.lastPlace
        ? { label: "Last place", tone: "last" }
        : ladder.lastPlace
          ? { label: "Loser's bracket", tone: "bowl" }
          : bowl.includes(m)
            ? { label: "Toilet bowl", tone: "bowl" }
            : ladder.safe.includes(m)
              ? { label: "Loser's bracket, safe", tone: "safe" }
              : { label: "Toilet bowl watch", tone: "bowl" }
  }
  return out
}
