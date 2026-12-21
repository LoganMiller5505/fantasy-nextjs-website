import { Bookmark, ChartNoAxesColumn, Heart, MessageCircle, Repeat2, Share } from "lucide-react";
import type { Author, ParentPost } from "@/lib/andy-schefter";
import { AuthorAvatar, AuthorName, Stat, formatDate, renderText } from "./tweet-card";

// The fan account's post that one of Andy's replies answers, shown above it as on Twitter: a thread
// line runs from its picture down to Andy's (TweetCard with `threaded`). No border below, so the two
// read as one conversation. Counts are for show.
export function ParentPostCard({ post, author }: { post: ParentPost; author: Author }) {
    return (
        <article className="flex gap-3 px-4 pt-3">
            <div className="flex flex-col items-center">
                <AuthorAvatar avatar={author.avatar} />
                <span aria-hidden className="mt-1 w-0.5 grow bg-border" />
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-1 pb-3">
                <p className="flex items-center gap-1 text-[15px]">
                    <AuthorName author={author} />
                    <span className="text-muted-foreground">·</span>
                    <time dateTime={post.date} className="shrink-0 text-muted-foreground">{formatDate(post.date)}</time>
                </p>

                <p className="whitespace-pre-wrap break-words text-[15px]">{renderText(post.text)}</p>

                <div className="mt-1 flex max-w-md justify-between text-sm text-muted-foreground">
                    <Stat icon={MessageCircle} count={post.replies} label="replies" hover="hover:text-sky-500" />
                    <Stat icon={Repeat2} count={post.retweets} label="reposts" hover="hover:text-emerald-500" />
                    <Stat icon={Heart} count={post.likes} label="likes" hover="hover:text-pink-500" />
                    <Stat icon={ChartNoAxesColumn} count={post.views} label="views" hover="hover:text-sky-500" />
                    <span className="flex gap-3">
                        <Bookmark className="size-[18px] hover:text-sky-500" aria-hidden />
                        <Share className="size-[18px] hover:text-sky-500" aria-hidden />
                    </span>
                </div>
            </div>
        </article>
    );
}
