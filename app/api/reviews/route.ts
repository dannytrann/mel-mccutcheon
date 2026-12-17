import { BUTTON_STYLE, MAX_CONTEXT, MAX_NAME, MAX_QUOTE, makeReviewToken, reviewHtml, siteOrigin } from "@/lib/reviews";
import { MEL } from "@/lib/site";
import { FROM, resend } from "@/lib/subscribe";

// Review form (components/ReviewForm.tsx). The review is emailed to Mel and
// only appears on the site once she publishes it. See lib/reviews.ts.

// Best-effort per-instance rate limit, same approach as /api/subscribe. Set
// higher because a whole audience can share one venue's Wi-Fi address.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function limited(ip: string, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) ?? {};
  } catch {
    return fail("Bad request");
  }

  // Honeypot: real visitors never see or fill this field.
  if (body.company) return Response.json({ ok: true });

  // The site adds its own quotation marks.
  const quote = text(body.quote).replace(/^["“”]+|["“”]+$/g, "").trim();
  const name = text(body.name);
  const context = text(body.show);

  if (!quote) return fail("Please write a few words about the show.");
  if (quote.length > MAX_QUOTE) return fail(`Please keep your review under ${MAX_QUOTE} characters.`);
  if (!name) return fail("Please enter your name.");
  if (name.length > MAX_NAME || context.length > MAX_CONTEXT) return fail("Please shorten the name or show.");
  if (body.consent !== true) return fail("Please tick the box to agree that your review can be shown publicly.");

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return fail("Too many attempts. Try again in a few minutes.", 429);

  try {
    const review = { quote, name, context };
    const link = `${siteOrigin(request)}/api/reviews/approve?token=${encodeURIComponent(makeReviewToken(review))}`;
    const test = process.env.VERCEL_ENV === "production" ? "" : "[TEST] ";
    const { error } = await resend().emails.send({
      from: FROM,
      to: MEL.bookingEmail,
      subject: `${test}New review from ${name}`,
      html: `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#1a1814">
<div style="max-width:560px;margin:0 auto;padding:36px 24px">
  <h1 style="font-size:24px;margin:0 0 24px">Someone left you a review</h1>
  ${reviewHtml(review)}
  <a href="${link}" style="${BUTTON_STYLE}">Review and publish</a>
  <p style="font-size:14px;line-height:1.5;color:#6b6457;margin:28px 0 0">It isn't on the website yet. The button opens a page where you can publish it. If you'd rather not, just ignore this email. The link works for 90 days.</p>
</div></body></html>`,
      text: `Someone left you a review:\n\n"${quote}"\n${name}${context ? `, ${context}` : ""}\n\nIt isn't on the website yet. To publish it, open this page and press Publish:\n${link}\n\nIf you'd rather not, just ignore this email. The link works for 90 days.`,
    });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("reviews: email failed", err);
    return fail("Something went wrong sending your review. Please try again.", 502);
  }

  return Response.json({ ok: true });
}
