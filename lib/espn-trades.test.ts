import { expect, test } from "vitest"
import type { RosterSpot, Trade } from "./espn"
import { settleTrades } from "./espn-trades"

const trade = (over: Partial<Trade> = {}): Trade => ({
  id: "t1", year: 2026, period: 13, pending: true, items: [{ player_id: 7, from: "Robert", to: "Max" }], ...over,
})
const on = (period: number, manager: string, player_id = 7): RosterSpot => ({
  year: 2026, period, manager, player_id, slot: "BE", starter: false, points: null, projected: null, pro_team: null,
})

// ESPN keeps listing some accepted trades as PENDING after they've gone through (2026 week 13)
test("a pending trade whose player is on his new team in a later week has gone through", () => {
  expect(settleTrades([trade()], [on(13, "Robert"), on(14, "Max")])[0].pending).toBe(false)
})

test("a pending trade stays pending until a later week shows the player on his new team", () => {
  expect(settleTrades([trade()], [on(13, "Robert"), on(13, "Max"), on(14, "Robert")])[0].pending).toBe(true)
  expect(settleTrades([trade()], [on(14, "Max", 8)])[0].pending).toBe(true)
  expect(settleTrades([trade()], [{ ...on(14, "Max"), year: 2025 }])[0].pending).toBe(true)
})

test("trades that aren't pending are left as they are", () => {
  const done = trade({ pending: false })
  expect(settleTrades([done], [])).toEqual([done])
})
