// Shared setup for the playoff rule tests: 2025's seeds, playoff weeks and played playoff sides
import { DIVISION_2025, LEAGUE_2025, SIDES_2025 } from "./fixtures-2025"
import { seedTable } from "./seeds"

export const seeds2025 = seedTable(SIDES_2025.filter((s) => !s.playoff), (m) => DIVISION_2025[m])
export const weeks2025 = LEAGUE_2025.weeks.filter((w) => w.year === 2025 && w.is_playoff)
// 2025's playoff sides through week n, as if only those weeks had been uploaded
export const upTo = (n: number) => SIDES_2025.filter((s) => s.playoff && s.week_no <= n)
