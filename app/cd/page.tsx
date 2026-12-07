import type { Metadata } from "next";
import Link from "next/link";

// Share link for the CD: melmccutcheon.ca/cd.
// Facebook, Instagram, etc. ignore "#cd" when building a link preview, so
// "/#cd" always shows the homepage image. This page has its own preview
// (the CD poster) and sends visitors on to the CD section of the homepage.
// The redirect is done in JavaScript on purpose: link-preview crawlers don't
// run it, so they read this page's tags instead of following to the homepage.

const TITLE = "Between Roots, the new CD from Mel McCutcheon";
const DESCRIPTION =
  "Listen to clips and order your copy. $30 each, 2 for $55, 3 for $75, 4 or more $20 each. Pick up at a show or have it mailed.";
const IMAGE = "/uploads/og-cd-between-roots.jpg";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/cd" },
  robots: { index: false, follow: true },
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: "/cd",
    siteName: "Mel McCutcheon",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: IMAGE, width: 1200, height: 630, alt: "Between Roots CD poster with pricing" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [IMAGE],
  },
};

export default function CdSharePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "2rem" }}>
      <script
        dangerouslySetInnerHTML={{ __html: `location.replace("/" + location.search + "#cd");` }}
      />
      <Link href="/#cd" style={{ color: "inherit" }}>
        Continue to Between Roots →
      </Link>
    </main>
  );
}
