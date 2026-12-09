import { notFound } from "next/navigation"
import { getPlayoffHome, playoffSeasons } from "@/lib/playoffs"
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
      <found.Component home={home} />
    </>
  )
}
