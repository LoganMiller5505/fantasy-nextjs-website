// How good each manager looks from their scores: the model behind the playoff race
// (playoff-race.ts) and the record odds (record-odds.ts). A weekly score is normal around the
// manager's true level, and that level is itself uncertain, the more so the fewer weeks are in.
//
// The settings below were checked against every regular-season score since 2024: each score was
// compared with what the model forecast for it, from the weeks it would have known.

import { sum } from "./stats"

// Weeks of league-average scoring each manager starts with, before their own scores take over.
// 8 forecast scores best, both from the weeks before a game and from every other week of the
// season.
export const PRIOR_WEEKS = 8

// How much wider than the model's own spread the playoff race forecasts a score. Forecasting from
// only the weeks played so far, the model put 24% of scores outside the range it gave 80% odds to,
// where 20% should land. Fitted by maximum likelihood: 1.065 to 1.09 whichever two seasons it is
// fitted on, and it forecast the third season better each time. The record odds forecast from the
// rest of the season, where the spread already fits, so they don't widen.
export const FORECAST_WIDEN = 1.075

export const mean = (xs: number[]) => sum(xs) / xs.length
// The sample spread (dividing by n - 1): the spread of a handful of scores, taken on its own,
// understates a team's real week-to-week swing
export const sd = (xs: number[]) => (xs.length < 2 ? 0 : Math.sqrt(sum(xs.map((x) => (x - mean(xs)) ** 2)) / (xs.length - 1)))

// `mean` and `sd`: a weekly score's center and spread. `doubt`: how unsure the mean itself is.
export type ScoreModel = { mean: number; sd: number; doubt: number }

// Each manager's model from the sides played so far (double weeks don't count). A handful of weeks
// says little about a manager, so their scores lean on the league's: their own count for
// n/(n + PRIOR_WEEKS) of the mix, half and half after PRIOR_WEEKS weeks. `doubt` shrinks as weeks are
// played; without it, one big opening week would read as a sure thing for the whole season.
// `widen`: a multiplier on both spreads (FORECAST_WIDEN for the playoff race).
export function scoreModel(
  managers: string[],
  played: { manager: string; pf: number; double: boolean }[],
  { widen = 1 }: { widen?: number } = {}
) {
  const scores = (m: string) => played.filter((s) => s.manager === m && !s.double).map((s) => s.pf)
  // Before a single game is in, everyone is the same unknown: any typical score will do, since
  // only the spread between managers matters
  const scored = played.filter((s) => !s.double).map((s) => s.pf)
  const all = scored.length >= 2 ? scored : [80, 120]
  return new Map<string, ScoreModel>(
    managers.map((m) => {
      const own = scores(m)
      const weight = own.length / (own.length + PRIOR_WEEKS)
      // Doubt about the level: how far a manager's own average can be off, plus how far the league
      // average they lean on can be off, which early in a season comes from only a few scores
      const doubt = Math.sqrt(sd(all) ** 2 / (own.length + PRIOR_WEEKS) + ((1 - weight) * sd(all)) ** 2 / all.length)
      return [
        m,
        {
          mean: own.length ? weight * mean(own) + (1 - weight) * mean(all) : mean(all),
          sd: widen * Math.sqrt((own.length ? weight * sd(own) ** 2 : 0) + (1 - weight) * sd(all) ** 2),
          doubt: widen * doubt,
        },
      ]
    })
  )
}

// The standard normal CDF, from erf (Abramowitz and Stegun 7.1.26, good to about 1e-7)
export function phi(x: number) {
  const z = Math.abs(x) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * z)
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  const erf = 1 - poly * Math.exp(-z * z)
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2
}

// The chance a score already on the board beats opponent `opp`'s, still to be drawn, when their
// true level is `level` (left out: unknown, so its doubt adds to the spread)
export function scoreChance(score: number, opp: ScoreModel, level?: number) {
  return level == null
    ? phi((score - opp.mean) / Math.sqrt(opp.sd ** 2 + opp.doubt ** 2))
    : phi((score - level) / opp.sd)
}
