import posthog from "posthog-js";

// Visitor analytics (PostHog): page views, time on page, scroll depth,
// clicks, heatmaps, session recordings and front-end errors. Custom events
// (show Details/Tickets clicks, mailing-list signups, email clicks) are
// captured where they happen in the components.
//
// Skipped when:
// - NEXT_PUBLIC_POSTHOG_KEY isn't set (local dev, or before PostHog is set up)
// - the page is inside the TinaCMS visual editor iframe, so Mel editing
//   the site doesn't show up as visitor traffic
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
const inEditor = window.self !== window.top || window.location.pathname.startsWith("/admin");

if (key && !inEditor) {
  try {
    posthog.init(key, {
      // Sent through our own domain (see rewrites in next.config.ts) so
      // ad blockers don't drop most of the traffic.
      api_host: "/ingest",
      ui_host: process.env.NEXT_PUBLIC_POSTHOG_UI_HOST ?? "https://us.posthog.com",
      // Pinned defaults: pageviews on client-side navigation, page-leave
      // events (time on page + scroll depth), heatmaps.
      defaults: "2026-08-30",
      capture_exceptions: true,
      session_recording: {
        // Never record what people type (e.g. the mailing-list email).
        maskAllInputs: true,
      },
    });
  } catch {
    // Analytics must never break the site.
  }
}
