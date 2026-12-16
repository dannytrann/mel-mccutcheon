#!/usr/bin/env node
// Emails the site owner a preview of the show changes waiting on the
// claude/show-updates branch. Run from main's copy of this file by
// .github/workflows/preview-show-updates.yml; nothing on the branch is executed.
//
//   node scripts/preview-show-updates.mjs <base-ref> <head-ref>
//
// Env: RESEND_API_KEY, NOTIFY_EMAIL, REVIEW_URL, REPO, RESEND_FROM (optional).
// Set DRY_RUN=1 to write show-updates-preview.html instead of sending.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const [base, head] = process.argv.slice(2);
if (!base || !head) throw new Error("usage: preview-show-updates.mjs <base-ref> <head-ref>");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const { RESEND_API_KEY, NOTIFY_EMAIL, REVIEW_URL = "", REPO = "", DRY_RUN } = process.env;
const FROM = process.env.RESEND_FROM || "Mel McCutcheon <onboarding@resend.dev>";
const HOME = "content/homepage/home.json";
const BLACKBIRD = "content/blackbird/shows.json";
const ALLOWED = [/^content\/homepage\/home\.json$/, /^content\/blackbird\/shows\.json$/, /^public\/(uploads|blackbird)\/[\w./-]+\.(jpe?g|png|webp)$/];

const mergeBase = git("merge-base", base, head);
const sha = git("rev-parse", head);
const files = git("diff", "--name-only", "--no-renames", mergeBase, head).split("\n").filter(Boolean);
if (!files.length) {
  console.log("No changes to preview.");
  process.exit(0);
}
const warnings = files.filter((f) => !ALLOWED.some((re) => re.test(f))).map((f) => `Unexpected file changed: ${f}`);

const json = (ref, path) => JSON.parse(git("show", `${ref}:${path}`));
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const norm = (v) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const key = (ev) => `${norm(ev.month)}-${Number(ev.day)}-${norm(ev.venue)}`;
const label = (ev) => `${ev.month} ${ev.day}: ${ev.title || ev.venue}`;

// Shows are matched within their own list, because listings carry no year: last
// January's show at a venue isn't this January's. Only Upcoming → Past is a move.
function changes(page, before, after) {
  const index = (s) => new Map(["upcoming", "past"].flatMap((list) => (s[list] ?? []).map((ev) => [`${list}:${key(ev)}`, { list, ev }])));
  const a = index(before);
  const b = index(after);
  const used = new Set();
  const out = [];
  for (const [k, { list, ev }] of b) {
    const from = [k, `upcoming:${key(ev)}`].find((c) => a.has(c) && !(c !== k && b.has(c)));
    const old = from && a.get(from);
    if (!old) {
      out.push({ page, kind: `New in ${list}`, isNew: true, ev, fields: Object.entries(ev).filter(([, v]) => v) });
      continue;
    }
    used.add(from);
    const moved = old.list !== list;
    const fields = [...new Set([...Object.keys(old.ev), ...Object.keys(ev)])]
      .filter((f) => (old.ev[f] ?? "") !== (ev[f] ?? ""))
      .map((f) => [f, `${old.ev[f] || "(blank)"} → ${ev[f] || "(blank)"}`]);
    if (moved || fields.length) out.push({ page, kind: moved ? "Moved to past" : "Changed", ev, fields });
  }
  for (const [k, { ev }] of a) if (!used.has(k)) out.push({ page, kind: "REMOVED", ev, fields: [] });
  return out;
}

const homeA = json(mergeBase, HOME);
const homeB = json(head, HOME);
const strip = ({ shows, ...rest }) => JSON.stringify([rest, { ...shows, upcoming: 0, past: 0 }]);
if (strip(homeA) !== strip(homeB)) warnings.push("Homepage content other than the show lists was changed.");

const homepage = changes("Homepage", homeA.shows, homeB.shows);
const all = [...homepage, ...changes("Blackbird page", json(mergeBase, BLACKBIRD), json(head, BLACKBIRD))];

// Same rule as notify-new-shows.mjs: a new date + venue in homepage Upcoming.
const live = new Set(json(base, HOME).shows.upcoming.map(key));
const emailed = homeB.shows.upcoming.filter((ev) => !live.has(key(ev)));
const notes = git("log", "--reverse", "--no-merges", "--format=%b", `${mergeBase}..${head}`)
  .split("\n")
  .filter((l) => l.trim() && !/^(Co-Authored-By|Claude-Session):/i.test(l))
  .join("\n");

const posterUrl = (p) => (String(p).startsWith("/") ? `https://raw.githubusercontent.com/${REPO}/${sha}/public${encodeURI(p)}` : "");
const card = (c) => `<div style="padding:20px 0;border-top:1px solid #e3ddd2">
  <p style="margin:0 0 6px;font-size:13px;color:#a97f3f"><b>${esc(c.kind)}</b> · ${esc(c.page)}</p>
  <p style="margin:0 0 10px;font-size:18px;font-weight:bold">${esc(label(c.ev))}</p>
  ${c.ev.poster && (c.isNew || c.fields.some(([f]) => f === "poster")) ? `<img src="${esc(posterUrl(c.ev.poster))}" alt="Poster" width="260" style="display:block;width:260px;max-width:100%;height:auto;margin:0 0 12px">` : ""}
  ${c.fields.map(([f, v]) => `<p style="margin:0 0 4px;font-size:14px;word-break:break-word"><b>${esc(f)}:</b> ${esc(v)}</p>`).join("")}
</div>`;

const subscriberLine = emailed.length
  ? `Approving also emails every show-updates subscriber about: ${emailed.map(label).join("; ")}. That can't be unsent.`
  : "Approving won't email subscribers.";
const subject = `${warnings.length ? "CHECK CAREFULLY: " : ""}Approve ${all.length} show update${all.length === 1 ? "" : "s"} for Mel's site?`;
const html = `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#1a1814">
<div style="max-width:600px;margin:0 auto;padding:32px 24px">
  <h1 style="font-size:24px;margin:0 0 12px">Show updates waiting for you</h1>
  <p style="font-size:15px;line-height:1.5">Nothing is live yet. ${esc(subscriberLine)}</p>
  ${warnings.length ? `<div style="padding:12px;border:2px solid #b3261e;color:#b3261e;font-size:14px"><b>Don't approve without checking:</b><br>${warnings.map(esc).join("<br>")}</div>` : ""}
  <p style="margin:20px 0"><a href="${esc(REVIEW_URL)}" style="display:inline-block;padding:12px 22px;background:#a97f3f;color:#fff;text-decoration:none">Review and approve</a></p>
  <p style="font-size:13px;color:#6b6457;line-height:1.5">On GitHub, press <b>Merge pull request</b>, then <b>Confirm merge</b>, to publish. To decline, press <b>Close pull request</b>. Do nothing and it stays off the site.</p>
  ${notes ? `<div style="font-size:14px;line-height:1.5;white-space:pre-wrap;padding:12px 0"><b>Notes from the check</b>\n${esc(notes)}</div>` : ""}
  ${all.map(card).join("")}
</div></body></html>`;
const text = [
  `Nothing is live yet. ${subscriberLine}`,
  ...warnings.map((w) => `WARNING: ${w}`),
  `Review and approve: ${REVIEW_URL}`,
  notes,
  ...all.map((c) => [`${c.kind} (${c.page}): ${label(c.ev)}`, ...c.fields.map(([f, v]) => `  ${f}: ${v}`)].join("\n")),
].filter(Boolean).join("\n\n");

if (DRY_RUN) {
  writeFileSync("show-updates-preview.html", html);
  console.log(`DRY_RUN: ${subject}\n\n${text}`);
  process.exit(0);
}
if (!RESEND_API_KEY || !NOTIFY_EMAIL) throw new Error("RESEND_API_KEY and NOTIFY_EMAIL must be set");
const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ from: FROM, to: [NOTIFY_EMAIL], subject, html, text }),
});
if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`);
console.log(`Sent preview ${(await res.json()).id}`);
