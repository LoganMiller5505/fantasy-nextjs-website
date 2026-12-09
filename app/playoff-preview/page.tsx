import Link from "next/link"
import { CONCEPTS } from "./_concepts"
import { PHASES } from "./_components/phases"

// Index of the playoff home page prototypes: each concept, live and replayed on 2025
export default function PlayoffPreviewIndex() {
  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1>Playoff home page prototypes</h1>
        <p className="text-muted-foreground">
          The playoff page takes over once the regular season is fully scored. Each concept can be viewed live or replayed on 2025, week by week.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {CONCEPTS.map((c) => (
          <div key={c.key} className="space-y-2 rounded-lg border p-4">
            <div>
              <Link href={`/playoff-preview/${c.key}`} className="font-semibold hover:underline">
                {c.name}
              </Link>
              <p className="text-sm text-muted-foreground">{c.blurb}</p>
            </div>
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
    </div>
  )
}
