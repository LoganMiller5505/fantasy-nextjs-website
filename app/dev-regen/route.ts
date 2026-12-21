// TEMPORARY test route (delete after testing): regenerates one tweet's fan replies in dev
import { generateReplies, replyProgress } from "@/lib/replies"

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 })
  const since = new URL(request.url).searchParams.get("progress")
  if (since) return Response.json(await replyProgress(new Date(since)))
  const id = new URL(request.url).searchParams.get("id")
  if (!id) return new Response("id?", { status: 400 })
  const started = Date.now()
  const q = new URL(request.url).searchParams
  await generateReplies(id, { better: q.has("better"), upgrade: q.has("upgrade") })
  return Response.json({ id, seconds: Math.round((Date.now() - started) / 1000) })
}
