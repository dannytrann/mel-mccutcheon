"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import posthog from "posthog-js";
import styles from "./ReviewForm.module.css";

type Status = "idle" | "sending" | "sent" | "error";
const OTHER = "other";

// Sends a review to Mel (app/api/reviews), who decides whether to publish it.
export default function ReviewForm({ shows }: { shows: { label: string; value: string }[] }) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [show, setShow] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus("sending");
    setMessage("");
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quote: form.get("quote"),
          name: form.get("name"),
          show: show === OTHER ? form.get("otherShow") : show,
          consent: form.get("consent") === "on",
          company: form.get("company"),
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.error || "Something went wrong. Please try again.");
      posthog.capture("review_submitted");
      setStatus("sent");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className={styles.form} role="status">
        <h2 className={styles.thanks}>Thank you!</h2>
        <p>Your review is on its way to Mel. Once she&apos;s read it, it may appear on the website.</p>
        <Link href="/#shows">See upcoming shows →</Link>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span>Which show did you see?</span>
        <select required value={show} onChange={(e) => setShow(e.target.value)} className={styles.input}>
          <option value="" disabled>
            Choose one
          </option>
          {shows.map((s) => (
            <option key={s.label} value={s.value}>
              {s.label}
            </option>
          ))}
          <option value="Private event">A private event</option>
          <option value="Between Roots CD">I&apos;m reviewing the CD</option>
          <option value={OTHER}>Another show</option>
        </select>
      </label>

      {show === OTHER ? (
        <label className={styles.field}>
          <span>Where was it?</span>
          <input name="otherShow" required maxLength={100} className={styles.input} />
        </label>
      ) : null}

      <label className={styles.field}>
        <span>Your review</span>
        <textarea name="quote" required rows={6} maxLength={1000} className={styles.input} />
      </label>

      <label className={styles.field}>
        <span>Your name, as you&apos;d like it shown</span>
        <input name="name" required maxLength={60} autoComplete="name" className={styles.input} />
      </label>

      <label className={styles.consent}>
        <input type="checkbox" name="consent" required />
        <span>I agree that my review and name can be shown publicly.</span>
      </label>

      {/* Honeypot, hidden from people and screen readers. */}
      <input name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className={styles.honeypot} />

      <button type="submit" className={styles.button} disabled={status === "sending"}>
        {status === "sending" ? "Submitting…" : "Submit review"}
      </button>

      {status === "error" ? (
        <p className={styles.error} role="alert">
          {message}
        </p>
      ) : null}
      <p className={styles.note}>
        Mel reads every review before it goes on the website. <Link href="/privacy">Privacy</Link>
      </p>
    </form>
  );
}
