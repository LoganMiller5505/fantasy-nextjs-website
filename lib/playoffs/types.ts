import type { Division } from "@/lib/league"

// Shared shapes for the playoff home page: seeds, the championship bracket, the loser's-bracket ladder
// and the phase of the season. Everything here is derived from the league tables (lib/playoffs/*).

export type Seed = { seed: number; manager: string; wins: number; losses: number; pf: number; division: Division | null; divisionWinner: boolean }
// feed: where an unknown slot's team will come from ("Winner of 4 v 5", "Lowest remaining seed")
export type Slot = { manager: string | null; seed: number | null; points: number | null; won: boolean | null; feed?: string }
export type Matchup = { a: Slot; b: Slot; kind: "round" | "title" | "third" }
export type RoundStatus = "played" | "next" | "later"
export type BracketRound = { round: 1 | 2 | 3; week: number; label: string; status: RoundStatus; games: Matchup[]; byes: Slot[] }
export type Bracket = { rounds: BracketRound[]; champion: string | null; runnerUp: string | null; third: string | null; outIn: Record<string, 1 | 2 | 3> }
// A rung whose team isn't known yet (its game this week isn't settled) has no manager and a feed
export type Rung = { position: number; manager: string | null; seed: number | null; wins: number; losses: number; points: number; move: "up" | "down" | null; feed?: string }
export type LadderWeek = { week: number; status: RoundStatus; order: Rung[]; games: Matchup[] } // order: the ranking going into the week
// safe: teams that can no longer finish last
export type Ladder = { weeks: LadderWeek[]; standing: Rung[]; lastPlace: string | null; safe: string[] }
export type Phase = { kind: "regular" } | { kind: "round"; round: 1 | 2 | 3 } | { kind: "champion" }
