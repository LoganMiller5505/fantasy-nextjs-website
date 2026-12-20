import { getPlayoffHome, type PlayoffHome } from "@/lib/playoffs"
import { getLiveRound, getSeasonStory } from "@/lib/playoffs/espn"
import { matchLive } from "@/lib/playoffs/live"
import { PlayoffHomePage } from "./_components/playoffs/playoff-home"
import { Rankings, SectionCards, Welcome } from "./_components/playoffs/home-sections"
import { soft } from "./_components/playoffs/util"

// Rebuilt from the database at most every 5 minutes (like the stats pages), so the page switches to the
// playoffs, and follows them round by round, as each week's sheet is uploaded
export const revalidate = 300

export default async function Page() {
  const home = await playoffs()
  if (home && home.phase.kind !== "regular") {
    const [live, story] = await Promise.all([
      soft("live scores", () => getLiveRound(home.year)),
      home.standings ? soft("season story", () => getSeasonStory(home.year)) : null,
    ])
    return <PlayoffHomePage home={home} live={live && matchLive(home.bracket, home.ladder, live)} story={story} />
  }
  return (
    <div className="space-y-10">
      <Welcome />
      <SectionCards />
      <Rankings />
    </div>
  )
}

// The live season's playoff state. If it can't be read, the everyday home page still shows.
async function playoffs(): Promise<PlayoffHome | null> {
  try {
    return await getPlayoffHome({ year: null, asOf: null })
  } catch (e) {
    // Just the error's name: a database error can carry connection details
    console.error("Home page: couldn't load the playoffs, showing the regular home page:", e instanceof Error ? e.name : "unknown error")
    return null
  }
}
