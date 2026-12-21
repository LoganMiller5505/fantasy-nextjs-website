import Link from "next/link";
import { connection } from "next/server";
import { ANDY, PROFILE, statusPath, type Tweet } from "@/lib/andy-schefter";
import { personaFor } from "@/lib/personas";
import { isPoster } from "@/lib/poster";
import { upgradeBacklog } from "@/lib/replies";
import { getReplyBacklog, getTweets } from "@/lib/tweets";
import { ACCOUNTS, pickerAccount } from "./accounts";
import { posterLogout } from "./actions";
import { AiUsage } from "./ai-usage";
import { FeedSeen } from "./back-to-feed";
import { Composer } from "./composer";
import { ParentPostCard } from "./parent-post";
import { ProfileHeader, type FeedTab } from "./profile-header";
import { RepliesBacklog } from "./replies-status";
import { FollowUpCard, TweetCard } from "./tweet-card";
import { TweetEditor } from "./tweet-editor";
import { UndoDeleteProvider } from "./undo-delete";

// The profile and one tab of Andy's tweets: his own posts (/andy-schefter), or his replies to the fan
// accounts' posts, each under the post it answers (/andy-schefter/with_replies). Posters also get the
// composer (on Replies, for a reply), the fan-reply backlog and the Gemini usage line, and can edit.
export async function Feed({ tab }: { tab: FeedTab }) {
    // Always rendered per request: the feed changes whenever someone posts, and so does who's a poster
    await connection();
    const replies = tab === "replies";
    const [tweets, poster] = await Promise.all([getTweets({ replies }), isPoster()]);
    const [backlog, upgrade] = poster ? await Promise.all([getReplyBacklog(), upgradeBacklog()]) : [null, 0];

    return (
        // A Twitter-style center column. Negative margins cancel <main>'s padding so it runs
        // flush under the site header, and edge to edge on phones.
        <div className="-mx-4 -my-6 sm:mx-auto sm:border-x sm:max-w-[600px]">
            <ProfileHeader profile={PROFILE} tab={tab} />
            {poster && <Composer avatar={PROFILE.avatar} reply={replies ? { accounts: ACCOUNTS } : undefined} />}
            {backlog && <RepliesBacklog missing={backlog.missing} writing={backlog.writing} upgrade={upgrade} />}
            {poster && <AiUsage />}
            <FeedSeen />
            {replies && tweets.length === 0 && (
                <p className="border-b px-4 py-8 text-center text-muted-foreground">Andy hasn&apos;t replied to anyone yet.</p>
            )}
            {poster ? (
                <UndoDeleteProvider>
                    {tweets.map((tweet) => (
                        <TweetEditor
                            key={tweet.id}
                            tweet={tweet}
                            avatar={PROFILE.avatar}
                            reply={tweet.parent ? { accounts: ACCOUNTS, account: pickerAccount(personaFor(tweet.parent.persona)) } : undefined}
                        >
                            <FeedTweet tweet={tweet} canEdit />
                        </TweetEditor>
                    ))}
                </UndoDeleteProvider>
            ) : (
                tweets.map((tweet) => <FeedTweet key={tweet.id} tweet={tweet} />)
            )}

            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                {poster ? (
                    <form action={posterLogout}>
                        <button type="submit" className="hover:text-foreground hover:underline">Stop posting as Andy</button>
                    </form>
                ) : (
                    <Link href="/andy-schefter/login" className="hover:text-foreground hover:underline">Post as Andy</Link>
                )}
            </div>
        </div>
    );
}

// One of Andy's tweets on the feed: a reply comes under the post it answers, and his follow-ups
// come under the tweet, joined by the thread line
function FeedTweet({ tweet, canEdit }: { tweet: Tweet; canEdit?: boolean }) {
    const href = statusPath(tweet.id);
    const followUps = tweet.followUps ?? [];
    const card = <TweetCard tweet={tweet} author={ANDY} href={href} canEdit={canEdit} threaded={!!tweet.parent} continues={followUps.length > 0} />;
    if (!tweet.parent && followUps.length === 0) return card;
    return (
        <div>
            {tweet.parent && <ParentPostCard post={tweet.parent} author={personaFor(tweet.parent.persona)} />}
            {card}
            {followUps.map((f, i) => (
                <FollowUpCard key={f.id} followUp={f} date={tweet.date} href={href} last={i === followUps.length - 1} canEdit={canEdit} />
            ))}
        </div>
    );
}
