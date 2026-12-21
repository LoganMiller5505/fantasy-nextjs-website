import Image from "next/image";
import { Bookmark, ChartNoAxesColumn, Heart, MessageCircle, Repeat2, Share } from "lucide-react";
import { cn } from "cn";
import type { FollowUp, PROFILE, Tweet } from "@/lib/andy-schefter";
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

function formatDate(date: string) {
    const d = new Date(`${date}T00:00Z`);
    return (d.getUTCFullYear() === new Date().getUTCFullYear() ? sameYearFormat : otherYearFormat).format(d);
}

// Tint @mentions, #hashtags and links like Twitter does (the split's capture group lands on odd indexes)
function renderText(text: string) {
    return text.split(/(@\w+|#\w+|https?:\/\/\S+)/).map((part, i) =>
        i % 2 ? <span key={i} className="text-sky-500">{part}</span> : part
    );
}

// One tweet. `continues`: Andy's follow-ups come next (FollowUpCard), so the thread line goes on
// down from its picture.
export function TweetCard({ tweet, profile, canEdit, continues }: { tweet: Tweet; profile: typeof PROFILE; canEdit?: boolean; continues?: boolean }) {
    return (
        <article className={cn("flex gap-3 px-4 py-3", !continues && "border-b")}>
            <ThreadAvatar src={profile.avatar} below={continues} />

            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex items-center gap-1 text-[15px]">
                    <span className="truncate font-bold">{profile.name}</span>
                    <VerifiedBadge className="size-4" />
                    <span className="truncate text-muted-foreground">@{profile.handle}</span>
                    <span className="text-muted-foreground">·</span>
                    <time dateTime={tweet.date} className="shrink-0 text-muted-foreground">{formatDate(tweet.date)}</time>
                    {canEdit && (
                        <span className="ml-auto flex shrink-0 items-center gap-0.5">
                            <FollowUpButton tweetId={tweet.id} avatar={profile.avatar} />
                            <EditTweetButton />
                            <DeleteTweetButton id={tweet.id} />
                        </span>
                    )}
                </p>

                {tweet.text && <p className="whitespace-pre-wrap break-words text-[15px]">{renderText(tweet.text)}</p>}

                {tweet.images && tweet.images.length > 0 && <TweetMedia images={tweet.images} />}

                {tweet.poll && <PollCard poll={tweet.poll} />}

                {/* For show only, so these are plain text rather than buttons */}
                <div className="mt-1 flex max-w-md justify-between text-sm text-muted-foreground">
                    <Stat icon={MessageCircle} count={tweet.replies} label="replies" hover="hover:text-sky-500" />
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

// A picture with the thread line coming down into it (`above`) and going on below it (`below`),
// reaching across the card's padding without taking up room
function ThreadAvatar({ src, above, below }: { src: string; above?: boolean; below?: boolean }) {
    return (
        <div className="flex flex-col items-center">
            {above && <span aria-hidden className="-mt-3 mb-1 h-2 w-0.5 bg-border" />}
            <Image src={src} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />
            {below && <span aria-hidden className="-mb-3 mt-1 w-0.5 flex-1 bg-border" />}
        </div>
    );
}

// One of Andy's follow-ups under his tweet on the feed, joined to it by the thread line. Posters can
// edit and delete it.
export function FollowUpCard({ followUp, date, profile, last, canEdit }: { followUp: FollowUp; date: string; profile: typeof PROFILE; last: boolean; canEdit?: boolean }) {
    const card = (
        <article className={cn("flex gap-3 px-4 py-3", last && "border-b")}>
            <ThreadAvatar src={profile.avatar} above below={!last} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex items-center gap-1 text-[15px]">
                    <span className="truncate font-bold">{profile.name}</span>
                    <VerifiedBadge className="size-4" />
                    <span className="truncate text-muted-foreground">@{profile.handle}</span>
                    <span className="text-muted-foreground">·</span>
                    <time dateTime={date} className="shrink-0 text-muted-foreground">{formatDate(date)}</time>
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
    return canEdit ? <FollowUpEditor followUp={followUp} avatar={profile.avatar}>{card}</FollowUpEditor> : card;
}

function Stat({ icon: Icon, count, label, hover }: { icon: typeof Heart; count: number; label: string; hover: string }) {
    return (
        <span className={cn("flex items-center gap-1 transition-colors", hover)}>
            <Icon className="size-[18px]" aria-hidden />
            <span aria-label={`${count.toLocaleString("en-US")} ${label}`}>{compact.format(count)}</span>
        </span>
    );
}
