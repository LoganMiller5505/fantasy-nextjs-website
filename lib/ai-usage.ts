import "server-only"
import { sql } from "@/lib/db"

// The Gemini API's free quota, as this site has used it (content.ai_usage, db/05_ai_replies.sql).
// Google has no endpoint for remaining quota, so lib/replies.ts counts each request here, and when
// Google refuses one for the day's quota, its error says the limit and when it resets: that's kept
// too. Requests made outside this site with the same Google project aren't counted (AI Studio's
// usage page has those: USAGE_URL). Days are in Pacific time, as Google counts them for daily quotas.

// Google's own rate-limit page for the project (its quota errors link here)
export const USAGE_URL = "https://ai.dev/rate-limit"

// Counts one call to a model: `requests` round trips (one per step), and the tokens they used
export async function recordUsage(model: string, requests: number, inputTokens = 0, outputTokens = 0) {
  await sql`
    insert into content.ai_usage (day, model, requests, input_tokens, output_tokens)
    values ((now() at time zone 'America/Los_Angeles')::date, ${model}, ${requests}, ${inputTokens}, ${outputTokens})
    on conflict (day, model) do update set
      requests = ai_usage.requests + excluded.requests,
      input_tokens = ai_usage.input_tokens + excluded.input_tokens,
      output_tokens = ai_usage.output_tokens + excluded.output_tokens,
      updated_at = now()
  `.catch((error) => console.warn("Counting Gemini usage failed:", error))
}

type QuotaError = { statusCode?: number; responseBody?: string }
type Detail = {
  "@type"?: string
  violations?: { quotaId?: string; quotaValue?: string; quotaDimensions?: { model?: string } }[]
  retryDelay?: string
}

// From a 429: if it's the day's quota that ran out, keep the limit and when it comes back. A
// per-minute limit passes in a minute, so it isn't kept.
export async function recordLimit(model: string, error: QuotaError | undefined) {
  if (error?.statusCode !== 429 || !error.responseBody) return
  let details: Detail[]
  try {
    details = (JSON.parse(error.responseBody) as { error?: { details?: Detail[] } }).error?.details ?? []
  } catch {
    return
  }
  const daily = details.flatMap((d) => d.violations ?? []).find((v) => /PerDay/i.test(v.quotaId ?? ""))
  if (!daily) return
  const limit = Number(daily.quotaValue)
  const delay = parseFloat(details.find((d) => d["@type"]?.endsWith("RetryInfo"))?.retryDelay ?? "")
  await sql`
    insert into content.ai_usage (day, model, version, daily_limit, limited_until)
    values ((now() at time zone 'America/Los_Angeles')::date, ${model}, ${daily.quotaDimensions?.model ?? null}, ${Number.isFinite(limit) ? limit : null},
            now() + ${Number.isFinite(delay) ? `${delay} seconds` : null}::interval)
    on conflict (day, model) do update set
      version = coalesce(ai_usage.version, excluded.version),
      daily_limit = coalesce(excluded.daily_limit, ai_usage.daily_limit),
      limited_until = coalesce(excluded.limited_until, ai_usage.limited_until),
      updated_at = now()
  `.catch((e) => console.warn("Keeping a Gemini quota limit failed:", e))
}

export type ModelUsage = {
  model: string
  version: string | null
  requests: number
  inputTokens: number
  outputTokens: number
  // Requests a day, as Google last said (on any day); null until a model has hit it once
  dailyLimit: number | null
  // When the day's quota comes back, if it's out now
  outUntil: string | null
}

// Today's usage of each model, in the order given, with the last daily limit Google gave for it
export async function getAiUsage(models: string[]): Promise<ModelUsage[]> {
  const rows = await sql`
    select m.model,
           coalesce(t.version, (select version from content.ai_usage v where v.model = m.model and v.version is not null order by day desc limit 1)) as version,
           coalesce(t.requests, 0)::int as requests,
           coalesce(t.input_tokens, 0)::bigint as "inputTokens",
           coalesce(t.output_tokens, 0)::bigint as "outputTokens",
           (select daily_limit from content.ai_usage l where l.model = m.model and l.daily_limit is not null order by day desc limit 1) as "dailyLimit",
           case when t.limited_until > now() then t.limited_until end as "outUntil"
    from unnest(${models}::text[]) with ordinality as m(model, n)
    left join content.ai_usage t on t.model = m.model and t.day = (now() at time zone 'America/Los_Angeles')::date
    order by m.n
  `
  return rows.map((r) => ({
    ...(r as ModelUsage),
    inputTokens: Number(r.inputTokens),
    outputTokens: Number(r.outputTokens),
    outUntil: r.outUntil ? new Date(r.outUntil as string).toISOString() : null,
  }))
}
