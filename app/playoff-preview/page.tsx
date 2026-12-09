import Link from "next/link"
import { CONCEPTS } from "./_concepts"
import { PHASES } from "./_components/phases"

// Index of the playoff home page prototypes: each concept, live and replayed on 2025
export default function PlayoffPreviewIndex() {
  const goals = [...new Set(CONCEPTS.map((c) => c.goal))]
  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1>Playoff home page prototypes</h1>
        <p className="text-muted-foreground">Each concept can be viewed on the live season or replayed on 2025, week by week.</p>
      </div>
      {goals.map((goal) => (
        <section key={goal} className="space-y-3">
          <h2>{goal}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {CONCEPTS.filter((c) => c.goal === goal).map((c) => (
              <div key={c.key} className="space-y-2 rounded-lg border p-4">
                <Link href={`/playoff-preview/${c.key}`} className="font-semibold hover:underline">
                  {c.key.toUpperCase()}. {c.name}
                </Link>
                <div className="flex flex-wrap gap-1.5">
                  {PHASES.map((p) => (
                    <Link key={p.label} href={`/playoff-preview/${c.key}${p.query}`} className="rounded-md bg-muted px-2 py-1 text-xs hover:bg-muted/70">
                      {p.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
