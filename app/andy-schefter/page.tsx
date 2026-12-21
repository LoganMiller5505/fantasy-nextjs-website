import type { Metadata } from "next";
import { Feed } from "./feed";

export const metadata: Metadata = { title: "Andy Schefter" };

// Server actions run under the page's limit. Writing fan replies for a batch of tweets
// (writeMissingReplies) takes a few seconds a tweet, so allow the most Vercel's Hobby plan does.
export const maxDuration = 300;

// Andy's own posts (the Posts tab)
export default function AndySchefterPage() {
    return <Feed tab="posts" />;
}
