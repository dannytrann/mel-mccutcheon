"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import posthog from "posthog-js";
import { tinaField } from "tinacms/dist/react";
import type { HomepageData } from "@/lib/tina-types";
import { CD, MAX_QTY, PRICE_LABEL, priceFor, savingsFor, type Delivery } from "@/lib/cd";
import CdSnippets from "./CdSnippets";
import styles from "./CdOrder.module.css";

type Status = "idle" | "sending" | "sent" | "error";

// "Between Roots" CD section: details plus an order form. Orders are emailed
// to Mel (app/api/cd-order), who follows up with payment details.
export default function CdOrder({ data }: { data: HomepageData }) {
  const cd = data.cd;
  const [qty, setQty] = useState(1);
  const [delivery, setDelivery] = useState<Delivery>("pickup");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  if (!cd?.show) return null;
  const headingLines = (cd.heading ?? "").split("\n");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/cd-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          quantity: qty,
          delivery,
          address: form.get("address"),
          notes: form.get("notes"),
          company: form.get("company"),
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Something went wrong. Please try again.");
      posthog.capture("cd_order_submitted", { quantity: qty, delivery, total: priceFor(qty) });
      setStatus("sent");
      setMessage(
        `Thank you! Your order for ${qty} ${qty === 1 ? "CD" : "CDs"} has been sent. You'll receive an email at ${form.get("email")} to arrange payment and ${delivery === "mail" ? "shipping" : "pickup"}.`,
      );
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <section id="cd" className={styles.section}>
      <div className={styles.wrap}>
        <div className={styles.media}>
          {cd.image ? (
            <a
              href={cd.image}
              data-lightbox="cd"
              className={styles.image}
              data-tina-field={tinaField(cd, "image")}
              aria-label={`View the ${CD.title} CD flyer`}
            >
              <Image
                src={cd.image}
                alt={`${CD.title} by ${CD.artist}: CD cover, disc and track list`}
                width={1131}
                height={1600}
                sizes="(max-width: 900px) 100vw, 460px"
              />
            </a>
          ) : null}
        </div>

        <div className={styles.body}>
          {cd.eyebrow ? (
            <div className={styles.eyebrow} data-tina-field={tinaField(cd, "eyebrow")}>
              {cd.eyebrow}
            </div>
          ) : null}
          <h2 className={styles.heading} data-tina-field={tinaField(cd, "heading")}>
            {headingLines.map((line, i) => (
              <span key={i}>
                {line}
                {i < headingLines.length - 1 && <br />}
              </span>
            ))}
          </h2>
          <p className={styles.price}>{PRICE_LABEL}</p>
          <div className={styles.description} data-tina-field={tinaField(cd, "description")}>
            {(cd.description ?? "").split(/\n\s*\n/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <CdSnippets data={data} />

          <details className={styles.tracks}>
            <summary>Track list</summary>
            <ol>
              {CD.tracks.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <p className={styles.musicians}>{CD.musicians}</p>
          </details>

          {status === "sent" ? (
            <p className={styles.success} role="status">
              {message}
            </p>
          ) : (
            <form className={styles.form} onSubmit={onSubmit}>
              <h3 className={styles.formTitle}>Order your copy</h3>

              <div className={styles.row}>
                <label className={styles.field}>
                  <span>Name</span>
                  <input name="name" required autoComplete="name" className={styles.input} />
                </label>
                <label className={styles.field}>
                  <span>Email</span>
                  <input name="email" type="email" required autoComplete="email" className={styles.input} />
                </label>
              </div>

              <div className={styles.row}>
                <label className={styles.field}>
                  <span>
                    Phone <em>(optional)</em>
                  </span>
                  <input name="phone" type="tel" autoComplete="tel" className={styles.input} />
                </label>
                <label className={styles.field}>
                  <span>How many CDs?</span>
                  <select
                    name="quantity"
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className={styles.input}
                  >
                    {Array.from({ length: MAX_QTY }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "CD" : "CDs"} · ${priceFor(n)}
                        {savingsFor(n) > 0 ? ` (save $${savingsFor(n)})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <fieldset className={styles.delivery}>
                <legend>How would you like to get it?</legend>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name="delivery"
                    value="pickup"
                    checked={delivery === "pickup"}
                    onChange={() => setDelivery("pickup")}
                  />
                  <span>Pick it up at a show or in person</span>
                </label>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name="delivery"
                    value="mail"
                    checked={delivery === "mail"}
                    onChange={() => setDelivery("mail")}
                  />
                  <span>Mail it to me (shipping extra)</span>
                </label>
              </fieldset>

              {delivery === "mail" ? (
                <label className={styles.field}>
                  <span>Mailing address</span>
                  <textarea
                    name="address"
                    required
                    rows={3}
                    autoComplete="street-address"
                    placeholder={"Street address\nCity, Province\nPostal code"}
                    className={styles.input}
                  />
                </label>
              ) : null}

              <label className={styles.field}>
                <span>
                  Notes <em>(optional, e.g. a gift message or which show you&apos;ll be at)</em>
                </span>
                <textarea name="notes" rows={2} className={styles.input} />
              </label>

              {/* Honeypot, hidden from people and screen readers. */}
              <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />

              <div className={styles.submitRow}>
                <p className={styles.total}>
                  Total: <strong>${priceFor(qty)}</strong>
                  {delivery === "mail" ? " + shipping" : ""}
                  {savingsFor(qty) > 0 ? <em className={styles.saving}>(You save ${savingsFor(qty)})</em> : null}
                  <span>No payment now. You&apos;ll receive an email to arrange this.</span>
                </p>
                <button type="submit" className={styles.button} disabled={status === "sending"}>
                  {status === "sending" ? "Sending…" : "Send my order"}
                </button>
              </div>

              {status === "error" && message ? (
                <p className={styles.error} role="alert">
                  {message}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
