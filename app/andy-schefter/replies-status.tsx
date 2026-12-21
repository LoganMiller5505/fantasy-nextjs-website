'use client'

import { useEffect, useState, useSyncExternalStore, useTransition } from "react"
import { useRouter } from "next/navigation"
import { RefreshCw, Sparkles } from "lucide-react"
import { Spinner } from "@/components/ui/spinner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { regenerateReplies, upgradeAllReplies, writeMissingReplies } from "./actions"
import { RunProgressPanel, startRun, updateRun, useRun } from "./run-progress"

const POLL_MS = 3000

// Refreshes the page every few seconds while mounted. Pages render the components that use it only
// while replies are being written, so the polling stops once they're in.
function usePolling(enabled = true) {
  const router = useRouter()
  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => router.refresh(), POLL_MS)
    return () => clearInterval(timer)
  }, [router, enabled])
}

// Shown on a tweet's page while its fan replies are being written
export function RepliesPending() {
  usePolling()

  return (
    <div role="status" className="flex items-center gap-2 border-b px-4 py-3 text-sm text-muted-foreground">
      <Spinner className="size-4" />
      Fans are typing…
    </div>
  )
}

// For posters: has the fans write a tweet's replies again, with Flash (regenerateReplies: a thread
// that has replies keeps them if Flash can't write new ones)
export function RegenerateReplies({ id, label }: { id: string; label: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string>()

  function regenerate() {
    setError(undefined)
    startTransition(async () => {
      // On success the page swaps this button for "Fans are typing…", so only errors are kept here
      const result = await regenerateReplies(id)
      if (result.error) setError(result.error)
    })
  }

  return (
    <>
      {error && <span className="text-destructive">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={regenerate}
        title="Written with Gemini Flash, which has about 20 free requests a day (one per thread)"
        className="flex items-center gap-1.5 rounded-full px-3 py-1 font-bold text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-50"
      >
        {pending ? <Spinner className="size-4" /> : <RefreshCw className="size-4" aria-hidden />}
        {label}
      </button>
    </>
  )
}

// For posters, on the feed: how many tweets are waiting for fan replies, with buttons to write
// them (writeMissingReplies), and "Regenerate all" to write the threads not yet written by Flash
// again with Flash (upgradeAllReplies; `upgrade` is how many; hidden when there are none). While replies are being written, shows that instead, and once a run stops with tweets
// still waiting (it only has a few minutes), starts the next one.
export function RepliesBacklog({ missing, writing, upgrade }: { missing: number; writing: number; upgrade: number }) {
  if (writing > 0) return <BacklogWriting />
  return <BacklogIdle missing={missing} upgrade={upgrade} />
}

// A run the poster started from this tab: how many tweets were waiting when the last one started.
// Another run starts only if that one got through some, so a run where everything fails (out of
// quota, say) doesn't loop.
const CONTINUE_KEY = "fan-replies-continue"

const noSubscribe = () => () => {}

function remember(waiting: number) {
  sessionStorage.setItem(CONTINUE_KEY, String(waiting))
}

function BacklogWriting() {
  usePolling()
  const [run] = useRun()
  return <RunProgressPanel run={run} running />
}

function BacklogIdle({ missing, upgrade }: { missing: number; upgrade: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string>()
  const [run, dismiss] = useRun()
  // A rewrite batch that stopped (for time) having got some done: start the next one
  const carryRewrite = run?.kind === "rewrite" && upgrade > 0 && upgrade < (run.lastLeft ?? 0)
  // Once the next batch is asked for, keep refreshing (and showing the run as going) until it shows
  // as being written: it claims its first thread just after the action answers
  const [continuing, setContinuing] = useState(false)
  usePolling(continuing)
  // Read after hydration (the server can't see sessionStorage)
  const missingBefore = Number(useSyncExternalStore(noSubscribe, () => sessionStorage.getItem(CONTINUE_KEY) ?? "", () => ""))
  const carryingOn = continuing || carryRewrite || (missingBefore > 0 && missing > 0 && missing < missingBefore)

  // Not one that got nowhere (Flash overloaded or out for the day: the next would stop at once too)
  useEffect(() => {
    if (!carryRewrite) return
    const timer = setTimeout(() => {
      updateRun({ lastLeft: upgrade })
      setContinuing(true)
      void upgradeAllReplies().then((result) => {
        if (result.error) {
          setContinuing(false)
          setError(result.error)
        }
        router.refresh()
      })
    }, 3000)
    return () => clearTimeout(timer)
  }, [carryRewrite, upgrade, router])

  // Carry on with a run that stopped for time
  useEffect(() => {
    const before = Number(sessionStorage.getItem(CONTINUE_KEY))
    if (!before) return
    if (missing === 0 || missing >= before) {
      sessionStorage.removeItem(CONTINUE_KEY)
      return
    }
    const timer = setTimeout(() => {
      remember(missing)
      void writeMissingReplies().then(() => router.refresh())
    }, 3000)
    return () => clearTimeout(timer)
  }, [missing, router])

  function writeMissing() {
    startTransition(async () => {
      const result = await writeMissingReplies()
      if (result.error) setError(result.error)
      else {
        remember(missing)
        startRun("write", missing)
        setContinuing(true)
      }
    })
  }

  const bar = missing > 0 || upgrade > 0 || error
  return (
    <>
      {run && <RunProgressPanel run={run} running={carryingOn} onDismiss={dismiss} />}
      {bar && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-muted-foreground">
      {missing > 0 && <span>{missing} {missing === 1 ? "tweet is" : "tweets are"} waiting for fan replies.</span>}
      {error && <span className="text-destructive">{error}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-1">
        {missing > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={writeMissing}
            className="flex items-center gap-1.5 rounded-full px-3 py-1 font-bold text-sky-500 transition-colors hover:bg-sky-500/10 disabled:opacity-50"
          >
            {pending ? <Spinner className="size-4" /> : <RefreshCw className="size-4" aria-hidden />}
            Write them
          </button>
        )}
        {upgrade > 0 && <RegenerateAll count={upgrade} onError={setError} onStarted={() => setContinuing(true)} />}
      </span>
    </div>}
    </>
  )
}

// "Regenerate all", behind an explanation: rewrites the `count` threads not yet written by Flash
// with the current writing, a few a day, as Flash's free requests allow
function RegenerateAll({ count, onError, onStarted }: { count: number; onError: (error: string) => void; onStarted: () => void }) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function confirm() {
    startTransition(async () => {
      const result = await upgradeAllReplies()
      setOpen(false)
      if (result.error) onError(result.error)
      else {
        startRun("rewrite", count)
        onStarted()
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger className="flex items-center gap-1.5 rounded-full px-3 py-1 font-bold text-violet-500 transition-colors hover:bg-violet-500/10">
        <Sparkles className="size-4" aria-hidden />
        Regenerate all · {count}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rewrite {count} {count === 1 ? "thread" : "threads"} with Flash?</DialogTitle>
          <DialogDescription>
            These threads were written by Flash-Lite or an older version of the writing; threads already written by Flash are
            skipped. They&apos;re written again with Flash, oldest first, about 30 seconds each. Each keeps its replies until its new
            ones are in, then they&apos;re all replaced, including ones you edited or added (Andy&apos;s follow-ups stay). Flash has
            about 20 free requests a day, so this stops when they run out: press it again tomorrow to carry on from there.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={pending} />}>Cancel</DialogClose>
          <Button onClick={confirm} disabled={pending} className="bg-violet-600 text-white hover:bg-violet-700">
            {pending && <Spinner />}
            Regenerate all
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
