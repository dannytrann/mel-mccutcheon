import type { Metadata } from "next";
import Link from "next/link";
import { MEL } from "@/lib/site";
import styles from "./privacy.module.css";

export const metadata: Metadata = {
  title: "Privacy | Mel McCutcheon",
  description: "How melmccutcheon.ca uses cookies, site analytics and the show-updates mailing list.",
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.back}>
        ← Back to the site
      </Link>
      <h1 className={styles.title}>Privacy</h1>
      <p className={styles.updated}>Last updated December 17, 2026</p>

      <h2>Site analytics</h2>
      <p>
        This site uses <a href="https://posthog.com/privacy">PostHog</a> to understand how people use it: which
        pages are visited, how long people stay, how far they scroll, what they click, and roughly where visits
        come from (for example, a search engine or Instagram). PostHog sets a cookie so it can tell a returning
        visitor from a new one.
      </p>
      <p>
        Some visits are recorded as anonymous session replays (mouse movement, scrolling and clicks) so the site
        can be made easier to use. Anything typed into a form is hidden from those recordings. This information
        is used only to improve the site; it isn&apos;t sold or used for advertising.
      </p>
      <p>
        You can block or clear cookies in your browser settings at any time, and the site will still work
        normally.
      </p>

      <h2>Show-updates mailing list</h2>
      <p>
        If you sign up for show updates, your email address is stored with our email provider,{" "}
        <a href="https://resend.com/legal/privacy-policy">Resend</a>, and used only to send you news about
        upcoming shows. Every email includes a way to unsubscribe.
      </p>

      <h2>CD orders</h2>
      <p>
        If you order a CD, the details you enter (name, email, phone, mailing address and notes) are emailed to Mel
        so she can arrange payment and delivery. They aren&apos;t added to the mailing list or used for anything
        else.
      </p>

      <h2>Reviews</h2>
      <p>
        If you send a review, your name, the show you saw and your words are emailed to Mel. If she publishes it, they
        appear publicly on this site. To have a published review changed or removed, email the address below.
      </p>

      <h2>Questions</h2>
      <p>
        To ask what information we hold about you, or to have it deleted, email{" "}
        <a href={`mailto:${MEL.bookingEmail}`}>{MEL.bookingEmail}</a>.
      </p>
    </main>
  );
}
