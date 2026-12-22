import type { PlayoffHome } from "@/lib/playoffs"
import { TeamChip } from "./team-chip"
import { seedOf } from "./util"

// Teams knocked out of the title hunt so far, each stamped with the round it happened in (the
// runner-up isn't "knocked out", they lost the final)
export function KnockedOut({ home }: { home: PlayoffHome }) {
  const out = Object.entries(home.bracket.outIn).filter(([m]) => m !== home.bracket.runnerUp)
  if (!out.length) return null
  return (
    <section className="space-y-3">
      <h2>Knocked out</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {out.map(([m, round]) => (
          <div key={m} className="relative overflow-hidden rounded-lg border p-3">
            <TeamChip manager={m} seed={seedOf(home, m)?.seed} muted />
            <span className="absolute right-2 top-1/2 -translate-y-1/2 -rotate-6 rounded border-2 border-red-600/70 px-1.5 text-[0.65rem] font-bold uppercase text-red-600/80 dark:border-red-400/70 dark:text-red-400/80">
              Eliminated, R{round}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
