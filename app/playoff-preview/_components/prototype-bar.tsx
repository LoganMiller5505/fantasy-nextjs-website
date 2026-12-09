import Link from "next/link"
import { cn } from "cn"
import { CONCEPTS } from "../_concepts"
import { PHASES } from "./phases"

// Switches concept and phase on a prototype page. Not part of any design.
export function PrototypeBar({ concept, query, live }: { concept: string; query: string; live: boolean }) {
  const pill = (active: boolean) =>
    cn("whitespace-nowrap rounded-md px-2 py-1 text-xs", active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted")
  return (
    <div className="mb-8 space-y-2 rounded-lg border border-dashed p-2">
      <div className="flex items-center gap-1 overflow-x-auto">
        <Link href="/playoff-preview" className="mr-1 whitespace-nowrap px-1 text-xs font-semibold">Prototypes</Link>
        {CONCEPTS.map((c) => (
          <Link key={c.key} href={`/playoff-preview/${c.key}${query}`} className={pill(c.key === concept)}>
            {c.key.toUpperCase()}. {c.name}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-1 overflow-x-auto">
        {PHASES.map((p) => (
          <Link key={p.label} href={`/playoff-preview/${concept}${p.query}`} className={pill(p.query === query)}>
            {p.label}
          </Link>
        ))}
      </div>
      {!live && <p className="px-1 text-xs text-muted-foreground">2025 sample: no power rankings or media that year.</p>}
    </div>
  )
}
