import type { Metadata } from "next";
import blackbirdShows from "@/content/blackbird/shows.json";
import homeData from "@/content/homepage/home.json";
import type { HomepageData } from "@/lib/tina-types";
import { BLACKBIRD, SITE_URL, jsonLd } from "@/lib/site";
import BlackbirdContent from "./BlackbirdContent";

const TITLE = "Blackbird Productions | Live Jazz in Campbell River and Comox, BC";
const DESCRIPTION =
  "Blackbird Productions brings people together through music, art and community on Vancouver Island. Sunday jazz matinees at 40 Knots Winery and Rivercity Players, Jazz Nights and Jams at The Mex Pub.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/blackbird" },
  openGraph: {
    type: "website",
    locale: "en_CA",
    url: "/blackbird",
    siteName: "Blackbird Productions",
    title: TITLE,
    description: DESCRIPTION,
    images: [{ url: "/blackbird/40knots-sunset.jpg", alt: "The 40 Knots Winery vineyard at sunset" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/blackbird/40knots-sunset.jpg"],
  },
};

const ORG_ID = `${SITE_URL}/blackbird#org`;

const place = (name: string, street: string, city: string) => ({
  "@type": "Place",
  name,
  address: { "@type": "PostalAddress", streetAddress: street, addressLocality: city, addressRegion: "BC", addressCountry: "CA" },
});

// Street addresses for the venues Blackbird uses; others fall back to the name.
const VENUES: Record<string, object> = {
  "The Mex Pub, Courtenay": place("The Mex Pub", "1001 Ryan Road", "Courtenay"),
  "40 Knots Winery, Comox": place("40 Knots Winery", "2400 Anderton Road", "Comox"),
};

const event = (name: string, startDate: string, endDate: string | undefined, location: object, url: string, offers?: object) => ({
  "@type": "MusicEvent",
  name,
  startDate,
  ...(endDate ? { endDate } : {}),
  eventStatus: "https://schema.org/EventScheduled",
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  location,
  organizer: { "@id": ORG_ID },
  url,
  ...(offers ? { offers } : {}),
});

// Typed here so a list with no ticket links (or no shows) still compiles.
type UpcomingShow = { title: string; venue: string; start: string; end?: string; details?: string; tickets?: string };

const blackbirdJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORG_ID,
      name: BLACKBIRD.name,
      url: `${SITE_URL}/blackbird`,
      description: DESCRIPTION,
      email: `mailto:${BLACKBIRD.email}`,
      telephone: BLACKBIRD.phone,
      foundingDate: "2025-11-22",
      areaServed: ["Campbell River, BC", "Comox, BC", "Courtenay, BC", "Vancouver Island"],
      sameAs: [BLACKBIRD.facebook, BLACKBIRD.instagram],
    },
    ...(blackbirdShows.upcoming as UpcomingShow[]).map((show) =>
      event(
        show.title,
        show.start,
        show.end,
        VENUES[show.venue] ?? { "@type": "Place", name: show.venue },
        show.details ?? `${SITE_URL}/blackbird#shows`,
        show.tickets ? { "@type": "Offer", url: show.tickets, availability: "https://schema.org/InStock" } : undefined,
      ),
    ),
  ],
};

export default function BlackbirdPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(blackbirdJsonLd)} />
      <BlackbirdContent data={homeData as unknown as HomepageData} />
    </>
  );
}
