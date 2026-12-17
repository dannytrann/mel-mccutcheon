import { BUTTON_STYLE, esc, publishReview, readReviewToken, reviewHtml, type Review } from "@/lib/reviews";

// Opened from Mel's "new review" email. GET only shows the review: email
// scanners open links by themselves, so publishing takes a button press (POST).
// Plain HTML rather than a Next page, so the signed link isn't sent to analytics.

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#1a1814">
<main style="max-width:560px;margin:0 auto;padding:48px 24px">
<h1 style="font-size:26px;line-height:1.25;margin:0 0 24px">${title}</h1>
${body}
</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}

const p = (html: string) => `<p style="font-size:16px;line-height:1.55;margin:0 0 20px">${html}</p>`;
const expired = () => page("This link has expired", p("Review links work for 90 days. You can still add the review yourself in the <a href=\"/admin\" style=\"color:#8a6429\">site editor</a>."), 400);

const form = (token: string, label: string) =>
  `<form method="post" action="/api/reviews/approve"><input type="hidden" name="token" value="${esc(token)}"><button style="${BUTTON_STYLE}">${label}</button></form>`;

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const review = readReviewToken(token);
  if (!review) return expired();
  return page(
    "Publish this review?",
    `${reviewHtml(review)}${form(token, "Publish on my website")}
<p style="font-size:14px;line-height:1.5;color:#6b6457;margin:24px 0 0">Rather not? Just close this page and nothing will change.</p>`,
  );
}

export async function POST(request: Request) {
  const data = await request.formData().catch(() => null);
  const token = String(data?.get("token") ?? "");
  const review: Review | null = readReviewToken(token);
  if (!review) return expired();
  try {
    const result = await publishReview(review);
    return page(
      result === "added" ? "Published" : "Already published",
      `${reviewHtml(review)}${p(
        result === "added"
          ? "It will show up in your Reviews section in a few minutes."
          : "This review has already been added. If you just published it, give it a few minutes to show up.",
      )}${p('<a href="/#reviews" style="color:#8a6429">See your reviews</a>')}
<p style="font-size:14px;line-height:1.5;color:#6b6457;margin:0">You can change or remove it any time in the <a href="/admin" style="color:#8a6429">site editor</a>.</p>`,
    );
  } catch (err) {
    console.error("reviews: publish failed", err);
    return page("That didn't work", `${p("The review wasn't published. Please try again in a minute.")}${form(token, "Try again")}`, 502);
  }
}
