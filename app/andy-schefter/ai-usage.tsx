import { ExternalLink } from "lucide-react"
import { getAiUsage, USAGE_URL, type ModelUsage } from "@/lib/ai-usage"
import { ALL_MODELS, NEW_TWEET_MODELS, OTHER_MODELS } from "@/lib/replies"

// For posters, on the feed: how much of the Gemini free quota the fan replies have used today, and
// whether a model is out until the daily reset (lib/ai-usage.ts)
export async function AiUsage() {
  const usage = await getAiUsage(ALL_MODELS)

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">Gemini today</span>
      {usage.map((u) => <Model key={u.model} usage={u} />)}
      <a href={USAGE_URL} target="_blank" rel="noreferrer" className="ml-auto flex items-center gap-1 hover:text-foreground hover:underline">
        Usage in AI Studio <ExternalLink className="size-3" aria-hidden />
      </a>
    </div>
  )
}

function Model({ usage: u }: { usage: ModelUsage }) {
  const used = u.dailyLimit ? `${u.requests} of ${u.dailyLimit} requests` : `${u.requests} ${u.requests === 1 ? "request" : "requests"}`
  const tokens = u.inputTokens + u.outputTokens
  return (
    <span title={[u.version && `Model: ${u.version}`, `${tokens.toLocaleString("en-US")} tokens today`, u.dailyLimit ? null : "Daily limit not seen yet: it shows once Google refuses a request for it"].filter(Boolean).join("\n")}>
      {label(u.model)} <span className="text-muted-foreground/80">({role(u.model)})</span>:{" "}
      {u.outUntil ? (
        <span className="font-medium text-destructive">out of quota until {pacificTime(u.outUntil)}</span>
      ) : (
        used
      )}
    </span>
  )
}

// What a model is used for (lib/replies.ts)
function role(model: string) {
  return [
    NEW_TWEET_MODELS[0] === model && "writing threads",
    OTHER_MODELS.includes(model) && "lookups, checks and single replies",
    NEW_TWEET_MODELS.slice(1).includes(model) && "backup for new threads",
  ].filter(Boolean).join(", ")
}

// "gemini-flash-lite-latest" → "Flash-Lite"; other names as they are
function label(model: string) {
  const known: Record<string, string> = { "gemini-flash-latest": "Flash", "gemini-flash-lite-latest": "Flash-Lite" }
  return known[model] ?? model
}

// To the nearest minute: Google's reset lands a second or so before midnight
function pacificTime(iso: string) {
  return new Date(Math.round(Date.parse(iso) / 60_000) * 60_000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" })
}
