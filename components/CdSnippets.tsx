"use client";

import { useEffect, useRef, useState } from "react";
import type WaveSurfer from "wavesurfer.js";
import posthog from "posthog-js";
import { tinaField } from "tinacms/dist/react";
import type { HomepageData } from "@/lib/tina-types";
import styles from "./CdSnippets.module.css";

type Snippet = NonNullable<NonNullable<NonNullable<HomepageData["cd"]>["snippets"]>[number]>;

// Only one clip plays at a time across the whole list.
let playing: WaveSurfer | null = null;

function fmt(sec: number) {
  if (!Number.isFinite(sec)) return "0:00";
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function SnippetPlayer({ snippet }: { snippet: Snippet }) {
  const waveRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const src = snippet.audio ?? "";

  useEffect(() => {
    const el = waveRef.current;
    if (!el || !src) return;
    let ws: WaveSurfer | null = null;
    let cancelled = false;

    // Don't download the audio until the player is near the screen.
    const observer = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const { default: WaveSurferLib } = await import("wavesurfer.js");
        if (cancelled) return;
        ws = WaveSurferLib.create({
          container: el,
          url: src,
          height: 48,
          barWidth: 2,
          barGap: 2,
          barRadius: 2,
          normalize: true,
          waveColor: "#4a443a",
          progressColor: "#c99b56",
          cursorColor: "#eae5db",
          cursorWidth: 1,
          dragToSeek: true,
        });
        wsRef.current = ws;
        ws.on("ready", (d) => {
          setDuration(d);
          setReady(true);
        });
        ws.on("error", () => setFailed(true));
        ws.on("timeupdate", setTime);
        ws.on("play", () => {
          if (playing && playing !== ws) playing.pause();
          playing = ws;
          setIsPlaying(true);
        });
        ws.on("pause", () => setIsPlaying(false));
        ws.on("finish", () => {
          setIsPlaying(false);
          ws?.seekTo(0);
        });
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);

    return () => {
      cancelled = true;
      observer.disconnect();
      if (playing === ws) playing = null;
      ws?.destroy();
      wsRef.current = null;
    };
  }, [src]);

  function toggle() {
    const ws = wsRef.current;
    if (!ws || !ready) return;
    if (!ws.isPlaying()) posthog.capture("cd_snippet_played", { title: snippet.title });
    ws.playPause().catch(() => {});
  }

  if (!src) return null;

  return (
    <li className={styles.item}>
      <button
        type="button"
        className={styles.play}
        onClick={toggle}
        disabled={!ready}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${snippet.title ?? "clip"}`}
      >
        {isPlaying ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" />
            <rect x="14" y="5" width="4" height="14" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5z" />
          </svg>
        )}
      </button>
      <div className={styles.main}>
        <div className={styles.meta}>
          <span className={styles.title} data-tina-field={tinaField(snippet, "title")}>
            {snippet.title}
          </span>
          <span className={styles.time}>
            {failed ? "Couldn't load" : ready ? `${fmt(time)} / ${fmt(duration)}` : "Loading…"}
          </span>
        </div>
        <div ref={waveRef} className={styles.wave} data-tina-field={tinaField(snippet, "audio")} />
      </div>
    </li>
  );
}

// "Listen" block in the CD section: short MP3 previews with waveforms.
// Hidden until at least one clip is uploaded in Tina (homepage → CD → Listen).
export default function CdSnippets({ data }: { data: HomepageData }) {
  const snippets = (data.cd?.snippets ?? []).filter((s): s is Snippet => !!s?.audio);
  if (snippets.length === 0) return null;

  return (
    <div className={styles.listen} id="listen">
      <h3 className={styles.heading}>Listen</h3>
      <ul className={styles.list}>
        {snippets.map((s, i) => (
          <SnippetPlayer key={`${s.audio}-${i}`} snippet={s} />
        ))}
      </ul>
    </div>
  );
}
