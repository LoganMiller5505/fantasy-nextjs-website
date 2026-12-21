import { ChartNoAxesColumn, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { replyMoment, seeded, type Author, type Reply } from "@/lib/andy-schefter";
import { ANDY_KEY } from "@/lib/personas";
import { LikedByAndy } from "./liked-by-andy";
import { PersonaPicker } from "./persona-picker";
import { PollCard } from "./poll-card";
import { AuthorLikeButton, DeleteReplyButton, EditReplyButton, RewriteReplyButton } from "./reply-editor";
import { AuthorAvatar, AuthorName, Stat, formatDate, formatMoment, renderText } from "./tweet-card";

// One reply: who wrote it and when, who it answers, its poll if it has one, and its counts. `under`:
// how many replies are below it. `replyingTo`: the handles it answers (Twitter's "Replying to").
// `tweet`: the tweet it's under, for its time. Andy's own follow-ups (written by the poster) can be
// edited but not rewritten by the AI, and fans' replies carry "Liked by Andy", which posters toggle.
export function ReplyCard({ reply, author, replyingTo, tweet, canEdit, under = 0 }: {
    reply: Reply; author: Author; replyingTo: string[]; tweet: { id: string; date: string }; canEdit?: boolean; under?: number
}) {
    const andy = reply.persona === ANDY_KEY;
    const moment = replyMoment(tweet.date, tweet.id, reply.minutesAfter);
    const counts = replyCounts(reply);
    return (
        <article className="flex gap-3 border-b px-4 py-3">
            <AuthorAvatar avatar={author.avatar} />

            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex items-center gap-1 text-[15px]">
                    <AuthorName author={author} />
                    <span className="text-muted-foreground">·</span>
                    <time dateTime={moment.toISOString()} title={formatMoment(moment)} className="shrink-0 text-muted-foreground">
                        {formatDate(moment.toISOString().slice(0, 10))}
                    </time>
                    {canEdit && (
                        <span className="ml-auto flex shrink-0 gap-0.5">
                            <PersonaPicker parentId={reply.id} />
                            {!andy && <RewriteReplyButton under={under} />}
                            <EditReplyButton />
                            <DeleteReplyButton id={reply.id} />
                        </span>
                    )}
                </p>
                <ReplyingTo handles={replyingTo.filter((h) => h.toLowerCase() !== author.handle.toLowerCase())} />

                <p className="whitespace-pre-wrap break-words text-[15px]">{renderText(reply.text)}</p>
                {reply.poll && <PollCard poll={reply.poll} />}

                <div className="mt-1 flex max-w-md items-center justify-between text-sm text-muted-foreground">
                    <Stat icon={MessageCircle} count={reply.replies.length} label="replies" hover="hover:text-sky-500" />
                    <Stat icon={Repeat2} count={counts.reposts} label="reposts" hover="hover:text-emerald-500" />
                    <span className="flex items-center">
                        <Stat icon={Heart} count={reply.likes} label="likes" hover="hover:text-pink-500" />
                        {!andy && (canEdit
                            ? <AuthorLikeButton id={reply.id} liked={!!reply.liked} />
                            : reply.liked && <span className="ml-3 flex items-center" title="Liked by Andy" aria-label="Liked by Andy"><LikedByAndy /></span>)}
                    </span>
                    <Stat icon={ChartNoAxesColumn} count={counts.views} label="views" hover="hover:text-sky-500" />
                </div>
            </div>
        </article>
    );
}

// Reposts and views for a reply, made up from its likes, always the same for the same reply
function replyCounts(reply: Reply) {
    const rand = seeded(`counts:${reply.id}`);
    return {
        reposts: Math.round(reply.likes * (0.03 + rand() * 0.15)),
        views: Math.round(reply.likes * (25 + rand() * 75) + 40 + rand() * 400),
    };
}

// "Replying to @a", "@a and @b", "@a, @b and @c", or "@a, @b and 3 others"
function ReplyingTo({ handles }: { handles: string[] }) {
    if (handles.length === 0) return null;
    const tag = (h: string) => <span key={h} className="text-sky-500">@{h}</span>;
    const shown = handles.length > 3 ? handles.slice(0, 2) : handles;
    const rest = handles.length > 3 ? <span>{handles.length - 2} others</span> : null;
    const parts = [...shown.map(tag), ...(rest ? [rest] : [])];
    return (
        <p className="-mt-1 truncate text-sm text-muted-foreground">
            Replying to{" "}
            {parts.map((part, i) => (
                <span key={i}>
                    {i > 0 && (i === parts.length - 1 ? " and " : ", ")}
                    {part}
                </span>
            ))}
        </p>
    );
}
