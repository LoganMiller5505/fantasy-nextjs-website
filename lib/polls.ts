// Polls, on Andy's tweets (set by the poster) and on replies (an engagement farmer's, or the
// poster's): like Twitter's, 2 to 4 options of up to 25 characters, always over ("Final results").
// Shared by the poll editor and the server, so nothing here touches the database.
import type { Poll } from "@/lib/andy-schefter"

export const MIN_POLL_OPTIONS = 2
export const MAX_POLL_OPTIONS = 4
export const POLL_OPTION = 25

// A poll as typed in the editor: blank shares split what the others leave, and blank votes are made up
export type PollDraft = { options: string[]; shares: string[]; votes: string }

export const emptyPoll = (): PollDraft => ({ options: ["", ""], shares: ["", ""], votes: "" })

export const pollDraft = (poll: Poll): PollDraft => ({
  options: [...poll.options],
  shares: poll.shares.map(String),
  votes: String(poll.votes),
})

// The share the blank options split between them, or what's wrong with the typed ones
export function leftover(draft: PollDraft): { left: number; blanks: number } | { error: string } {
  let sum = 0
  let blanks = 0
  for (const s of draft.shares.slice(0, draft.options.length)) {
    if (s.trim() === "") { blanks++; continue }
    const n = Number(s)
    if (!Number.isInteger(n) || n < 0 || n > 100) return { error: "Each share is a whole percent, 0 to 100." }
    sum += n
  }
  if (sum > 100) return { error: `The shares add up to ${sum}%, over 100%.` }
  if (blanks === 0 && sum !== 100) return { error: `The shares add up to ${sum}%, not 100%.` }
  return { left: 100 - sum, blanks }
}

// The poll a draft makes: options trimmed and clipped, blank shares filled with what's left (one
// option usually well ahead), blank votes made up from the post's likes
export function finishPoll(raw: unknown, likes: number): { poll: Poll } | { error: string } {
  const draft = raw as Partial<PollDraft> | null
  if (!draft || !Array.isArray(draft.options) || !Array.isArray(draft.shares)) return { error: "That poll couldn't be read." }
  const options = draft.options.map((o) => String(o ?? "").trim())
  if (options.length < MIN_POLL_OPTIONS || options.length > MAX_POLL_OPTIONS) return { error: `A poll has ${MIN_POLL_OPTIONS} to ${MAX_POLL_OPTIONS} options.` }
  if (options.some((o) => !o)) return { error: "Fill in every poll option, or remove the empty ones." }
  if (options.some((o) => o.length > POLL_OPTION)) return { error: `Keep each poll option to ${POLL_OPTION} characters.` }
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return { error: "Two poll options are the same." }

  const shares = options.map((_, i) => String(draft.shares![i] ?? ""))
  const split = leftover({ options, shares, votes: "" })
  if ("error" in split) return split

  const filled = shares.map((s) => (s.trim() === "" ? null : Number(s)))
  const blankIdx = filled.flatMap((s, i) => (s == null ? [i] : []))
  if (blankIdx.length) {
    const weights = blankIdx.map(() => 0.15 + Math.random() ** 2)
    const total = weights.reduce((a, b) => a + b, 0)
    const parts = weights.map((w) => Math.floor((split.left * w) / total))
    parts[parts.indexOf(Math.max(...parts))] += split.left - parts.reduce((a, b) => a + b, 0)
    blankIdx.forEach((i, j) => { filled[i] = parts[j] })
  }

  const typed = String(draft.votes ?? "").replace(/[,\s]/g, "")
  let votes: number
  if (typed === "") votes = Math.max(12, Math.round(likes * (2 + Math.random() * 7)))
  else {
    votes = Number(typed)
    if (!Number.isInteger(votes) || votes < 1 || votes > 100_000_000) return { error: "Votes must be a whole number above 0." }
  }
  return { poll: { options, shares: filled as number[], votes } }
}
