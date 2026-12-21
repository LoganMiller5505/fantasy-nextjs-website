'use client'

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { Check, CircleAlert, Undo2, X } from "lucide-react"
import { cn } from "cn"
import { Spinner } from "@/components/ui/spinner"
import { statusPath } from "@/lib/andy-schefter"
import type { ProgressItem } from "@/lib/replies"
import { getRunProgress, type RunProgress } from "./actions"
import { ModelBadge } from "./tweet-card"

const POLL_MS = 3000
// About how long a thread takes before any have finished (the runs are paced at 30 seconds a thread)
const GUESS_SECONDS = 40
// Flash's free requests a day, until Google has said (it says when a request is refused for it)
const FLASH_DAILY_GUESS = 20

// The run the poster started from this tab (Regenerate all, or Write them): when, how many threads it
// had to do, which kind, and (for a rewrite) how many were left when its last batch started, so the
// page starts another batch only if that one got some done. Kept across the batches until dismissed.
const RUN_KEY = "fan-replies-run"
export type Run = { since: string; total: number; kind: "rewrite" | "write"; lastLeft?: number }

function readRun(): Run | null {
  try {
    const raw = sessionStorage.getItem(RUN_KEY)
    return raw ? (JSON.parse(raw) as Run) : null
  } catch {
    return null
  }
}

// Pressing the button again after a run stopped carries on the same run (same start, same list)
export function startRun(kind: Run["kind"], left: number) {
  const old = readRun()
  const run: Run = old?.kind === kind
    ? { ...old, total: Math.max(old.total, left), lastLeft: left }
    : { since: new Date().toISOString(), total: left, kind, lastLeft: left }
  sessionStorage.setItem(RUN_KEY, JSON.stringify(run))
}

export function updateRun(patch: Partial<Run>) {
  const old = readRun()
  if (old) sessionStorage.setItem(RUN_KEY, JSON.stringify({ ...old, ...patch }))
}

const noSubscribe = () => () => {}

// The run's record, read after hydration (the server can't see sessionStorage)
export function useRun(): [Run | null, () => void] {
  const [, setTick] = useState(0)
  const raw = useSyncExternalStore(noSubscribe, () => sessionStorage.getItem(RUN_KEY), () => null)
  let run: Run | null = null
  try {
    run = raw ? (JSON.parse(raw) as Run) : null
  } catch {}
  const dismiss = () => {
    sessionStorage.removeItem(RUN_KEY)
    setTick((t) => t + 1)
  }
  return [run, dismiss]
}

// For posters, on the feed: how a run of fan replies is going, refreshed every few seconds while
// `running`: how many are done, the thread being written now, the last few finished (with the model
// that wrote them, or why they weren't), about how long is left, and Flash's requests today. Once the
// run has stopped (`running` false) it says how it ended, until dismissed.
export function RunProgressPanel({ run, running, onDismiss }: { run: Run | null; running: boolean; onDismiss?: () => void }) {
  // With when it was fetched, for the time left (the clock isn't read while rendering)
  const [progress, setProgress] = useState<(RunProgress & { at: number }) | null>(null)
  const since = run?.since ?? ""

  useEffect(() => {
    let live = true
    const load = () => void getRunProgress(since).then((p) => live && setProgress(p && { ...p, at: Date.now() })).catch(() => {})
    load()
    if (!running) return () => { live = false }
    const timer = setInterval(load, POLL_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [since, running])

  if (!progress) {
    return running ? (
      <div role="status" className="flex items-center gap-2 border-b px-4 py-3 text-sm text-muted-foreground">
        <Spinner className="size-4" /> Fans are replying…
      </div>
    ) : null
  }

  const { current, done, doneCount, flash } = progress
  // A first write (a tweet just posted) while a finished rewrite run is still on show isn't part of it
  if (running && run && current && current.rewrite !== (run.kind === "rewrite")) run = null
  const rewrite = run ? run.kind === "rewrite" : (current?.rewrite ?? true)
  const left = (rewrite ? progress.outdated : progress.waiting) + (current ? 1 : 0)
  // Flash's requests left today (a request a thread; the one being written isn't counted yet)
  const flashLimit = flash?.dailyLimit ?? FLASH_DAILY_GUESS
  const flashLeft = flash ? (flash.outUntil ? 0 : Math.max(0, flashLimit - flash.requests)) : null
  // How many more can be written: the threads left, or for a rewrite (Flash only, no fallback) as
  // many as Flash has requests for today, if that's fewer
  const reachable = rewrite && flashLeft != null ? Math.max(current ? 1 : 0, Math.min(left, flashLeft)) : left
  const byFlash = reachable < left
  const target = doneCount + reachable
  const share = target ? Math.min(1, doneCount / target) : 1
  const elapsed = run ? (progress.at - Date.parse(run.since)) / 1000 : 0
  const each = doneCount > 0 && elapsed > 0 ? elapsed / doneCount : GUESS_SECONDS
  const last = done[0]
  const stoppedBy = !running && last && last.outcome !== "ready" ? last : undefined

  return (
    <div role="status" className="flex flex-col gap-2 border-b px-4 py-3 text-sm">
      <div className="flex items-center gap-2">
        {running ? <Spinner className="size-4 text-muted-foreground" /> : left === 0 ? <Check className="size-4 text-emerald-500" aria-hidden /> : <CircleAlert className="size-4 text-amber-500" aria-hidden />}
        <span className="font-bold">
          {running
            ? rewrite ? "Rewriting threads with Flash" : "Writing fan replies"
            : left === 0 ? (rewrite ? "Every thread is rewritten with Flash" : "Every tweet has replies") : "Stopped for now"}
        </span>
        <span
          className="tabular-nums text-muted-foreground"
          title={byFlash
            ? `${left} still to rewrite, but Flash has ${flash?.dailyLimit == null ? "about " : ""}${flashLeft} free requests left today (one a thread)`
            : `${left} still to ${rewrite ? "rewrite" : "write"}`}
        >
          {doneCount} of {target}
          {byFlash && <span className="ml-1.5 text-xs">(Flash&apos;s limit today, {left - reachable} more tomorrow)</span>}
        </span>
        {running && reachable > 0 && <span className="ml-auto text-muted-foreground">{duration(reachable * each)} left</span>}
        {!running && onDismiss && (
          <button type="button" onClick={onDismiss} aria-label="Dismiss" className="ml-auto rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={doneCount}>
        <div className={cn("h-full rounded-full transition-[width] duration-500", rewrite ? "bg-violet-500" : "bg-sky-500")} style={{ width: `${share * 100}%` }} />
      </div>

      {running && current && (
        <Line item={current} icon={<Spinner className="size-3.5 text-muted-foreground" />}>
          <span className="shrink-0 tabular-nums text-muted-foreground">{current.seconds}s</span>
        </Line>
      )}
      {done.map((item) => (
        <Line key={item.id} item={item} icon={<Outcome item={item} />}>
          {item.outcome === "ready" ? (
            <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
              <ModelBadge model={item.model ?? ""} version={item.version} />
              {item.replies} replies
            </span>
          ) : (
            <span className="shrink-0 text-muted-foreground">{item.outcome === "kept" ? "kept the old replies" : "failed"}</span>
          )}
        </Line>
      ))}
      {doneCount > done.length && <span className="text-xs text-muted-foreground">and {doneCount - done.length} more</span>}

      {stoppedBy?.error && <p className="text-xs text-destructive">{stoppedBy.error}</p>}
      {!running && left > 0 && rewrite && (
        <p className="text-xs text-muted-foreground">{left} still to rewrite: press Regenerate all to carry on{flash?.outUntil ? " once Flash is back" : ""}.</p>
      )}
      {flash && (
        <p className="text-xs text-muted-foreground">
          Flash today:{" "}
          {flash.outUntil
            ? <span className="text-destructive">out of requests until {new Date(flash.outUntil).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
            : `${flash.dailyLimit == null ? "about " : ""}${flashLeft} of ${flashLimit} requests left`}
        </p>
      )}
    </div>
  )
}

function Line({ item, icon, children }: { item: ProgressItem; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs">
      <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>
      <Link href={statusPath(item.id)} className="min-w-0 flex-1 truncate hover:underline" title={item.text}>
        {item.text}
      </Link>
      {children}
    </div>
  )
}

function Outcome({ item }: { item: ProgressItem }) {
  if (item.outcome === "ready") return <Check className="size-3.5 text-emerald-500" aria-label="Done" />
  if (item.outcome === "kept") return <Undo2 className="size-3.5 text-amber-500" aria-label="Kept the old replies" />
  return <X className="size-3.5 text-destructive" aria-label="Failed" />
}

// "about 4 min", "under a minute", "about 1 h 10 min"
function duration(seconds: number) {
  const minutes = Math.round(seconds / 60)
  if (minutes < 1) return "under a minute"
  if (minutes < 60) return `about ${minutes} min`
  return `about ${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`
}
