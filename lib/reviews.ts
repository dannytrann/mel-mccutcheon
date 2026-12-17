import { createHmac, timingSafeEqual } from "node:crypto";
import { SITE_URL } from "@/lib/site";

// Audience reviews sent from /review.
//
// Flow: the form POSTs to /api/reviews, which emails the review to Mel with a
// signed link. The link (/api/reviews/approve) shows the review and a Publish
// button; only pressing the button adds it to content/homepage/home.json. The
// review travels inside the link, so nothing is stored unless it's approved.

export type Review = { quote: string; name: string; context: string };

export const MAX_QUOTE = 1000;
export const MAX_NAME = 60;
export const MAX_CONTEXT = 100;

const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;

// "review:" keeps these signatures separate from the mailing-list tokens in
// lib/subscribe.ts, which use the same secret.
function sign(payload: string) {
  const secret = process.env.SUBSCRIBE_SECRET;
  if (!secret) throw new Error("SUBSCRIBE_SECRET is not set");
  return createHmac("sha256", secret).update(`review:${payload}`).digest("base64url");
}

export function makeReviewToken(review: Review, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ ...review, t: now })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readReviewToken(token: unknown, now = Date.now()): Review | null {
  if (typeof token !== "string") return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const { quote, name, context, t } = JSON.parse(Buffer.from(payload, "base64url").toString());
  return now - t > TOKEN_TTL_MS ? null : { quote, name, context };
}

// Where the approval link points: the live site, or the same preview
// deployment / dev server the review was sent from.
export function siteOrigin(request: Request) {
  if (process.env.VERCEL_ENV === "production") return SITE_URL;
  const preview = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return preview ? `https://${preview}` : new URL(request.url).origin;
}

// Previews publish to their own branch and never to main.
function targetBranch() {
  if (process.env.VERCEL_ENV === "production") return process.env.GITHUB_BRANCH || "main";
  const branch = process.env.VERCEL_GIT_COMMIT_REF;
  if (!branch || branch === "main") throw new Error("No preview branch to publish to");
  return branch;
}

const same = (a?: string | null, b?: string | null) => (a ?? "").trim() === (b ?? "").trim();

// Commits the review to the homepage content, just after the large featured
// one, which redeploys the site. Mel can edit or remove it in the site editor.
export async function publishReview(review: Review): Promise<"added" | "already"> {
  const { GITHUB_OWNER, GITHUB_REPO, GITHUB_PERSONAL_ACCESS_TOKEN } = process.env;
  if (!GITHUB_OWNER || !GITHUB_REPO || !GITHUB_PERSONAL_ACCESS_TOKEN) throw new Error("GitHub access is not set up");
  const branch = targetBranch();
  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/content/homepage/home.json`;
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${GITHUB_PERSONAL_ACCESS_TOKEN}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };

  // GitHub refuses the write if the file changed since it was read (409), so
  // re-read and try again instead of overwriting someone else's edit.
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers, cache: "no-store" });
    if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
    const file = await res.json();
    const home = JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
    const items: Review[] = (home.reviews.items ??= []);
    if (items.some((r) => same(r.quote, review.quote) && same(r.name, review.name))) return "already";
    items.splice(1, 0, review);

    const put = await fetch(url, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: "Add audience review approved by Mel",
        branch,
        sha: file.sha,
        content: Buffer.from(`${JSON.stringify(home, null, 2)}\n`).toString("base64"),
      }),
    });
    if (put.ok) return "added";
    if (put.status !== 409) throw new Error(`GitHub write failed: ${put.status}`);
  }
  throw new Error("GitHub write kept conflicting");
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// The review as it appears in the approval email and on the approval page.
export const reviewHtml = ({ quote, name, context }: Review) =>
  `<blockquote style="margin:0 0 28px;padding:4px 0 4px 18px;border-left:3px solid #a97f3f">
  <p style="font-size:18px;line-height:1.55;margin:0 0 12px;overflow-wrap:anywhere">“${esc(quote)}”</p>
  <p style="font-size:14px;margin:0;color:#6b6457"><strong style="color:#1a1814">${esc(name)}</strong>${context ? ` · ${esc(context)}` : ""}</p>
</blockquote>`;

export const BUTTON_STYLE =
  "display:inline-block;background:#8a6429;color:#fff;text-decoration:none;border:0;padding:15px 28px;font:600 16px Helvetica,Arial,sans-serif;cursor:pointer";
