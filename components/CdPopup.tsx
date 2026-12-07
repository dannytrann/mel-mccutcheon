"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import posthog from "posthog-js";
import type { HomepageData } from "@/lib/tina-types";
import { CD } from "@/lib/cd";
import styles from "./CdPopup.module.css";

// One-time pop-up for first-time visitors, pointing them at the CD section.
// Opens after a short delay or once they've scrolled a bit, whichever comes
// first, and never again on that browser after it's been shown. Skipped in
// the Tina editor, when the CD section is turned off, and when the visitor
// is already looking at the CD section.
const SEEN_KEY = "cd-popup-between-roots";
const DELAY_MS = 8000;

export default function CdPopup({ data }: { data: HomepageData }) {
  const cd = data.cd;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const enabled = !!cd?.show;

  useEffect(() => {
    if (!enabled) return;
    if (window.self !== window.top) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {
      return;
    }

    let done = false;
    const open = () => {
      if (done) return;
      done = true;
      cleanup();
      const section = document.getElementById("cd");
      const rect = section?.getBoundingClientRect();
      if (rect && rect.top < window.innerHeight && rect.bottom > 0) return;
      if (document.querySelector("dialog[open]")) return;
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {}
      dialogRef.current?.showModal();
      posthog.capture("cd_popup_shown");
    };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.25) open();
    };
    const timer = window.setTimeout(open, DELAY_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    }
    return cleanup;
  }, [enabled]);

  if (!enabled) return null;

  const close = () => dialogRef.current?.close();
  const goToCd = () => {
    posthog.capture("cd_popup_clicked");
    close();
    document.getElementById("cd")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="cd-popup-title"
      onClick={(e) => {
        // Click on the backdrop (outside the panel) closes it.
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={styles.panel}>
        <button type="button" className={styles.close} onClick={close} aria-label="Close">
          ×
        </button>
        {cd?.image ? (
          <div className={styles.image}>
            <Image src={cd.image} alt={`${CD.title} CD`} width={1131} height={1483} sizes="220px" />
          </div>
        ) : null}
        <div className={styles.copy}>
          <p className={styles.eyebrow}>New CD · {CD.title}</p>
          <h2 id="cd-popup-title" className={styles.heading}>
            {cd?.popupHeading || "Give the gift of music"}
          </h2>
          {cd?.popupText ? <p className={styles.text}>{cd.popupText}</p> : null}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={goToCd}>
              Order a CD
            </button>
            <button type="button" className={styles.secondary} onClick={close}>
              No thanks
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
