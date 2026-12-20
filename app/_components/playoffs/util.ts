import { TEAMS, type TeamKey } from "@/lib/power-rankings"
import type { PlayoffHome, Slot } from "@/lib/playoffs"

// Logo and alias for a manager, when they have one (2025's Cali and Nick don't)
export function teamInfo(manager: string | null) {
  const t = manager && manager in TEAMS ? TEAMS[manager as TeamKey] : null
  return { logo: t?.logoPath ?? null, alias: t?.alias ?? null }
}

export const initials = (manager: string) => manager.slice(0, 2).toUpperCase()

export function seedOf(home: PlayoffHome, manager: string | null) {
  return home.seeds.find((s) => s.manager === manager) ?? null
}

export const recordOf = (home: PlayoffHome, manager: string | null) => {
  const s = seedOf(home, manager)
  return s ? `${s.wins}-${s.losses}` : null
}

export const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`

export const fmt = (points: number | null) => (points == null ? null : points.toFixed(2))

// The current phase in words, for banners and headings
export function phaseTitle(home: PlayoffHome): { title: string; detail: string } {
  const { phase, bracket } = home
  const week = (round: number) => bracket.rounds[round - 1]?.week
  switch (phase.kind) {
    case "regular":
      return { title: "Regular season", detail: `The playoff page takes over once Week ${week(1)! - 1} is scored` }
    case "round": {
      const name = ["Round 1", "Semifinals", "Championship"][phase.round - 1]
      return { title: name, detail: `Week ${week(phase.round)}. Results after the week is uploaded` }
    }
    case "champion":
      return { title: "Champion crowned", detail: `${home.year} season complete` }
  }
}

// A slot's display name: the manager, or where they'll come from
export const slotName = (s: Slot) => s.manager ?? s.feed ?? "TBD"

// A home-page extra (live scores, the season story) that the page can do without: on any error it
// logs the error's name only (a database error can carry connection details) and gives null
export async function soft<T>(label: string, load: () => Promise<T>): Promise<T | null> {
  try {
    return await load()
  } catch (e) {
    console.error(`Home page: couldn't load ${label}:`, e instanceof Error ? e.name : "unknown error")
    return null
  }
}
