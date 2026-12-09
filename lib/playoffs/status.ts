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
  for (const { manager: m } of seeds.slice(6, 12)) {
    out[m] =
      m === ladder.lastPlace
        ? { label: "Last place", tone: "last" }
        : !ladder.lastPlace && ladder.safe.includes(m)
          ? { label: "Toilet bowl, safe", tone: "safe" }
          : { label: "Toilet bowl", tone: "bowl" }
  }
  return out
}
