import { CD, MAX_QTY, priceFor } from "@/lib/cd";
import { MEL } from "@/lib/site";
import { FROM, normalizeEmail, resend } from "@/lib/subscribe";

// CD order form (components/CdOrder.tsx). Nothing is charged on the site:
// the order is emailed to Mel, who replies to the buyer with payment and
// pickup/shipping details. Replying to the email goes straight to the buyer.
const ORDER_TO = MEL.bookingEmail;

// Best-effort per-instance rate limit, same approach as /api/subscribe.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function limited(ip: string, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function orderEmail(rows: [string, string][]) {
  const body = rows
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 16px 8px 0;vertical-align:top;color:#6b6457;white-space:nowrap">${esc(k)}</td><td style="padding:8px 0;white-space:pre-wrap">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f6f3ee;font-family:Helvetica,Arial,sans-serif;color:#1a1814">
<div style="max-width:560px;margin:0 auto;padding:36px 24px">
  <p style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#a97f3f;margin:0 0 12px">melmccutcheon.ca</p>
  <h1 style="font-size:24px;margin:0 0 20px">New CD order: ${esc(CD.title)}</h1>
  <table style="font-size:15px;line-height:1.5;border-collapse:collapse">${body}</table>
  <p style="font-size:13px;color:#6b6457;margin:28px 0 0">Reply to this email to answer the buyer directly with payment and pickup/shipping details.</p>
</div></body></html>`;
}

export async function POST(request: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill this field.
  if (body.company) return Response.json({ ok: true });

  const name = text(body.name, 120);
  const email = normalizeEmail(body.email);
  const phone = text(body.phone, 40);
  const qty = Number(body.quantity);
  const delivery = body.delivery === "mail" ? "mail" : body.delivery === "pickup" ? "pickup" : null;
  const address = text(body.address, 500);
  const notes = text(body.notes, 1000);

  if (!name) return Response.json({ error: "Please enter your name." }, { status: 400 });
  if (!email) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY)
    return Response.json({ error: `Please choose between 1 and ${MAX_QTY} CDs.` }, { status: 400 });
  if (!delivery) return Response.json({ error: "Please choose pickup or mail." }, { status: 400 });
  if (delivery === "mail" && !address)
    return Response.json({ error: "Please enter a mailing address." }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return Response.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });

  const total = priceFor(qty);
  const cds = `${qty} × ${CD.title}`;
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ["Phone", phone],
    ["Order", cds],
    ["Total", `$${total}${delivery === "mail" ? " + shipping" : ""}`],
    ["Delivery", delivery === "mail" ? "Mail it to me" : "Pickup (at a show or in person)"],
    ["Mailing address", delivery === "mail" ? address : ""],
    ["Notes", notes],
  ];

  try {
    const { error } = await resend().emails.send({
      from: FROM,
      to: ORDER_TO,
      replyTo: email,
      subject: `CD order: ${cds} for ${name}`,
      html: orderEmail(rows),
      text: rows
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n"),
    });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("cd-order: email failed", err);
    return Response.json(
      { error: `Something went wrong sending your order. Please try again, or email ${ORDER_TO}.` },
      { status: 502 },
    );
  }

  return Response.json({ ok: true, total });
}
