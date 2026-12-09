import { notFound } from "next/navigation"
import { getPlayoffHome, playoffSeasons } from "@/lib/playoffs"
import { phaseTitle } from "@/app/_components/playoffs/util"
import { parsePreviewParams } from "@/lib/playoffs/phase"
import { PrototypeBar } from "../_components/prototype-bar"
import { conceptByKey } from "../_concepts"

export default async function PreviewPage(props: PageProps<"/playoff-preview/[concept]">) {
  const { concept } = await props.params
  const found = conceptByKey(concept)
  if (!found) notFound()
  const { year, asOf } = parsePreviewParams(await props.searchParams, await playoffSeasons())
  const home = await getPlayoffHome({ year, asOf })
  const query = home.live ? "" : `?year=${home.year}${home.asOf != null ? `&asOf=${home.asOf}` : ""}`
  return (
    <>
      <PrototypeBar concept={found.key} query={query} live={home.live} />
      {home.phase.kind === "regular" ? (
        <div className="space-y-1 rounded-lg border p-6">
          <h1 className="text-xl font-semibold">{home.year} {phaseTitle(home).title.toLowerCase()}</h1>
          <p className="text-muted-foreground">{phaseTitle(home).detail}. Until then the home page stays as it is. Pick a 2025 view above to see this concept.</p>
        </div>
      ) : (
        <found.Component home={home} />
      )}
    </>
  )
}
