import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ANDY, type Reply } from "@/lib/andy-schefter";
import { personaFor } from "@/lib/personas";
import { isPoster } from "@/lib/poster";
import { getTweet } from "@/lib/tweets";
import { BackToFeed } from "../../back-to-feed";
import { ACCOUNTS } from "../../accounts";
import { ParentPostCard } from "../../parent-post";
import { AccountsProvider, PersonaPicker } from "../../persona-picker";
import { ReplyCard } from "../../reply-card";
import { ReplyEditor } from "../../reply-editor";
import { RegenerateReplies, RepliesPending } from "../../replies-status";
import { ModelBadge, TweetCard } from "../../tweet-card";

export const metadata: Metadata = { title: "Andy Schefter" };

// Replies are written in the background after Regenerate, and Rewrite and Add reply wait for the
// model; the first use of a week's playoff odds takes a while to work out
export const maxDuration = 300;

// One tweet and its fan replies, like a tweet's page on Twitter
export default async function StatusPage({ params }: PageProps<"/andy-schefter/status/[id]">) {
    // Per request: replies appear a few seconds after posting, and posters see controls
    await connection();
    const { id } = await params;
    const [tweet, poster] = await Promise.all([getTweet(id), isPoster()]);
    if (!tweet) notFound();

    const writing = tweet.replyStatus === "pending" && !tweet.replyStale;
    const failed = tweet.replyStatus === "failed" || (tweet.replyStatus === "pending" && tweet.replyStale);

    const page = (
        <div className="-mx-4 -my-6 sm:mx-auto sm:border-x sm:max-w-[600px]">
            <header className="flex items-center gap-6 border-b px-4 py-3">
                <BackToFeed />
                <h1 className="text-xl font-bold">Post</h1>
            </header>

            {tweet.parent && <ParentPostCard post={tweet.parent} author={personaFor(tweet.parent.persona)} />}
            <TweetCard tweet={tweet} author={ANDY} threaded={!!tweet.parent} focal />

            {writing && <RepliesPending />}
            {poster && !writing && (
                <div className="flex items-center gap-3 border-b px-4 py-2 text-sm text-muted-foreground">
                    {failed && (
                        <span className="min-w-0 break-words text-destructive">
                            The fans couldn&apos;t reply:{" "}
                            {tweet.replyStatus === "pending"
                                ? "the last run never finished (it probably timed out or the server restarted)."
                                : tweet.replyError ?? "unknown error. Check the server log."}
                        </span>
                    )}
                    {!failed && tweet.replyThread.length > 0 && (
                        <ModelBadge model={tweet.replyStatus === "ready" ? tweet.replyModel ?? "" : null} version={tweet.replyVersion} />
                    )}
                    {/* A regenerate that Flash couldn't do: the old replies stayed */}
                    {!failed && tweet.replyError && <span className="min-w-0 break-words">{tweet.replyError}</span>}
                    <span className="ml-auto flex shrink-0 items-center gap-1">
                        <PersonaPicker />
                        <RegenerateReplies id={tweet.id} label={failed ? "Retry" : tweet.replyThread.length ? "Regenerate replies" : "Write fan replies"} />
                    </span>
                </div>
            )}

            {/* Andy's follow-ups come first (they're stored ahead of the fans' replies) */}
            {tweet.replyThread.map((reply) => (
                <Thread
                    key={reply.id}
                    reply={reply}
                    replyingTo={[ANDY.handle, ...(tweet.parent ? [personaFor(tweet.parent.persona).handle] : [])]}
                    tweet={tweet}
                    poster={poster}
                />
            ))}
        </div>
    );
    return poster ? <AccountsProvider tweetId={tweet.id} accounts={ACCOUNTS}>{page}</AccountsProvider> : page;
}

const count = (reply: Reply): number => reply.replies.reduce((n, r) => n + 1 + count(r), 0);

// Who a reply to `reply` answers, as Twitter lists them: its author, then everyone it was answering,
// then anyone it tags; each once
function answering(reply: Reply, handle: string, before: string[]) {
    const tagged = [...reply.text.matchAll(/@(\w+)/g)].map((m) => m[1]);
    const seen = new Set<string>();
    return [handle, ...before, ...tagged].filter((h) => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()));
}

// A reply and the replies under it, indented with a thread line
function Thread({ reply, replyingTo, tweet, poster }: { reply: Reply; replyingTo: string[]; tweet: { id: string; date: string }; poster: boolean }) {
    const persona = personaFor(reply.persona);
    const card = <ReplyCard reply={reply} author={persona} replyingTo={replyingTo} tweet={tweet} canEdit={poster} under={count(reply)} />;

    return (
        <div>
            {poster ? <ReplyEditor reply={reply} avatar={persona.avatar}>{card}</ReplyEditor> : card}
            {reply.replies.length > 0 && (
                <div className="ml-9 border-l-2">
                    {reply.replies.map((child) => (
                        <Thread key={child.id} reply={child} replyingTo={answering(reply, persona.handle, replyingTo)} tweet={tweet} poster={poster} />
                    ))}
                </div>
            )}
        </div>
    );
}
