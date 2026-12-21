import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PROFILE, type Tweet } from "@/lib/andy-schefter";
import { isPoster } from "@/lib/poster";
import { getTweets } from "@/lib/tweets";
import { posterLogout } from "./actions";
import { Composer } from "./composer";
import { ProfileHeader } from "./profile-header";
import { FollowUpCard, TweetCard } from "./tweet-card";
import { TweetEditor } from "./tweet-editor";
import { UndoDeleteProvider } from "./undo-delete";

export const metadata: Metadata = { title: "Andy Schefter" };

export default async function AndySchefterPage() {
    // Always rendered per request: the feed changes whenever someone posts, and so does who's a poster
    await connection();
    const [tweets, poster] = await Promise.all([getTweets(), isPoster()]);

    return (
        // A Twitter-style center column. Negative margins cancel <main>'s padding so it runs
        // flush under the site header, and edge to edge on phones.
        <div className="-mx-4 -my-6 sm:mx-auto sm:border-x sm:max-w-[600px]">
            <ProfileHeader profile={PROFILE} />
            {poster && <Composer avatar={PROFILE.avatar} />}
            {poster ? (
                <UndoDeleteProvider>
                    {tweets.map((tweet) => (
                        <div key={tweet.id}>
                            <TweetEditor tweet={tweet} avatar={PROFILE.avatar}>
                                <TweetCard tweet={tweet} profile={PROFILE} canEdit continues={hasFollowUps(tweet)} />
                            </TweetEditor>
                            <FollowUps tweet={tweet} canEdit />
                        </div>
                    ))}
                </UndoDeleteProvider>
            ) : (
                tweets.map((tweet) => (
                    <div key={tweet.id}>
                        <TweetCard tweet={tweet} profile={PROFILE} continues={hasFollowUps(tweet)} />
                        <FollowUps tweet={tweet} />
                    </div>
                ))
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

const hasFollowUps = (tweet: Tweet) => (tweet.followUps?.length ?? 0) > 0;

// Andy's follow-ups under one of his tweets, joined to it by the thread line
function FollowUps({ tweet, canEdit }: { tweet: Tweet; canEdit?: boolean }) {
    const followUps = tweet.followUps ?? [];
    return followUps.map((f, i) => (
        <FollowUpCard key={f.id} followUp={f} date={tweet.date} profile={PROFILE} last={i === followUps.length - 1} canEdit={canEdit} />
    ));
}
