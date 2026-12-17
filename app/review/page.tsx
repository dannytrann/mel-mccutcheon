import type { Metadata } from "next";
import Link from "next/link";
import ReviewForm from "@/components/ReviewForm";
import home from "@/content/homepage/home.json";
import { reviewShows } from "@/lib/review-shows";
import type { ShowLike } from "@/lib/seo";
import styles from "./review.module.css";

// melmccutcheon.ca/review: linked from the Reviews section and from the QR
// code on cards at shows, so it's short and works well on a phone.

export const metadata: Metadata = {
  title: "Share your experience | Mel McCutcheon",
  description: "Were you at a Mel McCutcheon show? Tell Mel what you thought.",
  alternates: { canonical: "/review" },
  robots: { index: false, follow: true },
};

// The list of shows depends on today's date.
export const dynamic = "force-dynamic";

export default function ReviewPage() {
  const shows = reviewShows(home.shows.upcoming as ShowLike[], home.shows.past as ShowLike[]);
  return (
    <main className={styles.page}>
      <Link href="/#reviews" className={styles.back}>
        ← Back to reviews
      </Link>
      <h1 className={styles.title}>
        Share your
        <br />
        experience
      </h1>
      <ReviewForm shows={shows} />
    </main>
  );
}
