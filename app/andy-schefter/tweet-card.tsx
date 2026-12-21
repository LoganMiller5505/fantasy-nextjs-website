import Image from "next/image";
import Link from "next/link";
import { Bookmark, ChartNoAxesColumn, Heart, MessageCircle, Repeat2, Share, UserRound } from "lucide-react";
import { cn } from "cn";
import { ANDY, PROFILE, REPLY_VERSION, modelLabel, replyMoment, type Author, type FollowUp, type Tweet } from "@/lib/andy-schefter";
import { DeleteTweetButton } from "./delete-tweet-button";
import { DeleteFollowUpButton, EditFollowUpButton, FollowUpButton, FollowUpEditor } from "./follow-up";
import { VerifiedBadge } from "./profile-header";
import { EditTweetButton } from "./tweet-editor";
import { TweetMedia } from "./tweet-media";
import { PollCard } from "./poll-card";

const compact = new Intl.NumberFormat("en-US", { notation: "compact" });

// Dates have no time or timezone, so format in UTC to show them exactly as written
const sameYearFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const otherYearFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function formatDate(date: string) {
    const d = new Date(`${date}T00:00Z`);
    return (d.getUTCFullYear() === new Date().getUTCFullYear() ? sameYearFormat : otherYearFormat).format(d);
}

// A moment (lib/andy-schefter.ts replyMoment) as Twitter's full timestamp: "7:42 PM · Oct 19, 2026"
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const fullDateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const formatMoment = (moment: Date) => `${timeFormat.format(moment)} · ${fullDateFormat.format(moment)}`;

// Tint @mentions, #hashtags and links like Twitter does (the split's capture group lands on odd indexes)
export function renderText(text: string) {
    return text.split(/(@\w+|#\w+|https?:\/\/\S+)/).map((part, i) =>
        i % 2 ? <span key={i} className="text-sky-500">{part}</span> : part
    );
}

// One tweet. With `href` (its status page), the date and the reply count link there, as on Twitter.
// `threaded`: a reply shown under the post it answers (ParentPostCard), so the thread line comes
// down into its picture. `continues`: Andy's follow-ups come next (FollowUpCard), so the line goes on
// down from it. `focal`: the tweet on its own page, with its full time and views under it, as on
// Twitter.
export function TweetCard({ tweet, author, href, canEdit, threaded, continues, focal }: { tweet: Tweet; author: Author; href?: string; canEdit?: boolean; threaded?: boolean; continues?: boolean; focal?: boolean }) {
    const date = <time dateTime={tweet.date} className="shrink-0 text-muted-foreground">{formatDate(tweet.date)}</time>;
    const replies = <Stat icon={MessageCircle} count={tweet.replies} label="replies" hover="hover:text-sky-500" />;

    return (
        <article className={cn("flex gap-3 px-4 py-3", !continues && "border-b")}>
            {threaded || continues ? (
                <ThreadAvatar avatar={author.avatar} above={threaded} below={continues} />
            ) : (
                <AuthorAvatar avatar={author.avatar} />
            )}

            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex items-center gap-1 text-[15px]">
                    <AuthorName author={author} />
                    {!focal && <span className="text-muted-foreground">·</span>}
                    {!focal && (href ? <Link href={href} className="shrink-0 hover:underline">{date}</Link> : date)}
                    {canEdit && (
                        <span className="ml-auto flex shrink-0 items-center gap-0.5">
                            <ModelBadge model={tweet.replyModel} version={tweet.replyVersion} writing={tweet.replyWriting} />
                            <FollowUpButton tweetId={tweet.id} />
                            <EditTweetButton />
                            <DeleteTweetButton id={tweet.id} />
                        </span>
                    )}
                </p>

                {tweet.text && <p className="whitespace-pre-wrap break-words text-[15px]">{renderText(tweet.text)}</p>}

                {tweet.images && tweet.images.length > 0 && <TweetMedia images={tweet.images} />}

                {tweet.poll && <PollCard poll={tweet.poll} />}

                {focal && (
                    <p className="mt-2 text-[15px] text-muted-foreground">
                        <time dateTime={replyMoment(tweet.date, tweet.id, 0).toISOString()}>{formatMoment(replyMoment(tweet.date, tweet.id, 0))}</time>
                        {" · "}
                        <span className="font-bold text-foreground">{compact.format(tweet.views)}</span> Views
                    </p>
                )}

                {/* For show only, so these are plain text rather than buttons (bar the link to the replies) */}
                <div className="mt-1 flex max-w-md justify-between text-sm text-muted-foreground">
                    {href ? <Link href={href} aria-label="Replies">{replies}</Link> : replies}
                    <Stat icon={Repeat2} count={tweet.retweets} label="reposts" hover="hover:text-emerald-500" />
                    <Stat icon={Heart} count={tweet.likes} label="likes" hover="hover:text-pink-500" />
                    <Stat icon={ChartNoAxesColumn} count={tweet.views} label="views" hover="hover:text-sky-500" />
                    <span className="flex gap-3">
                        <Bookmark className="size-[18px] hover:text-sky-500" aria-hidden />
                        <Share className="size-[18px] hover:text-sky-500" aria-hidden />
                    </span>
                </div>
            </div>
        </article>
    );
}

// For posters: the state of a tweet's fan replies, at a glance. "In Progress" (orange) while they're
// being written; "Updated" (violet) by Flash with the current writing; "Lite" (grey) by Flash-Lite;
// "Old" for an older version of the writing or from before models were kept ("Regenerate all"
// rewrites Lite and Old ones). Nothing while a thread has no replies ready.
export function ModelBadge({ model, version, writing }: { model?: string | null; version?: number | null; writing?: boolean }) {
    const badge = (label: string, title: string, color: string) => (
        <span title={title} className={cn("mr-1 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap", color)}>
            {label}
        </span>
    );
    if (writing) return badge("In Progress", "Its fan replies are being written right now", "bg-orange-500/15 text-orange-500");
    if (model == null) return null;
    if (!model || (version ?? 0) < REPLY_VERSION)
        return badge("Old", `Fan replies from an older version of the writing${model ? ` (${modelLabel(model)})` : ""}`, "bg-muted text-muted-foreground");
    if (/lite/i.test(model)) return badge("Lite", `Fan replies written by ${modelLabel(model)}`, "bg-slate-500/15 text-slate-500");
    return badge("Updated", `Fan replies written by ${modelLabel(model)} with the current writing`, "bg-violet-500/15 text-violet-500");
}

// A picture with the thread line coming down into it (`above`) and going on below it (`below`),
// reaching across the card's padding without taking up room
function ThreadAvatar({ avatar, above, below }: { avatar: Author["avatar"]; above?: boolean; below?: boolean }) {
    return (
        <div className="flex flex-col items-center">
            {above && <span aria-hidden className="-mt-3 mb-1 h-2 w-0.5 bg-border" />}
            <AuthorAvatar avatar={avatar} />
            {below && <span aria-hidden className="-mb-3 mt-1 w-0.5 flex-1 bg-border" />}
        </div>
    );
}

// One of Andy's follow-ups under his tweet on the feed, joined to it by the thread line. `href`: the
// tweet's page, where the fans' answers to it are. Posters can edit and delete it.
export function FollowUpCard({ followUp, date, href, last, canEdit }: { followUp: FollowUp; date: string; href: string; last: boolean; canEdit?: boolean }) {
    const card = (
        <article className={cn("flex gap-3 px-4 py-3", last && "border-b")}>
            <ThreadAvatar avatar={ANDY.avatar} above below={!last} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex items-center gap-1 text-[15px]">
                    <AuthorName author={ANDY} />
                    <span className="text-muted-foreground">·</span>
                    <Link href={href} className="shrink-0 hover:underline">
                        <time dateTime={date} className="text-muted-foreground">{formatDate(date)}</time>
                    </Link>
                    {canEdit && (
                        <span className="ml-auto flex shrink-0 gap-0.5">
                            <EditFollowUpButton />
                            <DeleteFollowUpButton id={followUp.id} />
                        </span>
                    )}
                </p>
                <p className="whitespace-pre-wrap break-words text-[15px]">{renderText(followUp.text)}</p>
                <div className="mt-1 flex text-sm text-muted-foreground">
                    <Stat icon={Heart} count={followUp.likes} label="likes" hover="hover:text-pink-500" />
                </div>
            </div>
        </article>
    );
    return canEdit ? <FollowUpEditor followUp={followUp} avatar={PROFILE.avatar}>{card}</FollowUpEditor> : card;
}

export function AuthorName({ author }: { author: Author }) {
    return (
        <>
            <span className="truncate font-bold">{author.name}</span>
            {author.verified && <VerifiedBadge className="size-4" />}
            <span className="truncate text-muted-foreground">@{author.handle}</span>
        </>
    );
}

// A picture, or an emoji on a colored circle for the made-up fan accounts
export function AuthorAvatar({ avatar, className }: { avatar: Author["avatar"]; className?: string }) {
    if ("src" in avatar) {
        return <Image src={avatar.src} alt="" width={40} height={40} className={cn("size-10 shrink-0 rounded-full object-cover", className)} />;
    }
    return (
        <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-xl", avatar.bg, className)}>
            {"emoji" in avatar ? avatar.emoji : <UserRound className="mt-[30%] size-full text-white/90" strokeWidth={1.5} />}
        </span>
    );
}

export function Stat({ icon: Icon, count, label, hover }: { icon: typeof Heart; count: number; label: string; hover: string }) {
    return (
        <span className={cn("flex items-center gap-1 transition-colors", hover)}>
            <Icon className="size-[18px]" aria-hidden />
            <span aria-label={`${count.toLocaleString("en-US")} ${label}`}>{compact.format(count)}</span>
        </span>
    );
}
