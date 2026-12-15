"use client";

import { useEffect, useRef, useState } from "react";
import { HOME } from "@/content/home";
import s from "./home.module.css";

/** Demo button: hold for one second to "pay". Shows the done state, then resets. Nothing is sent. */
export function HoldToPay() {
  const [mode, setMode] = useState<"idle" | "holding" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (mode !== "done") return;
    const t = setTimeout(() => setMode("idle"), 2600);
    return () => clearTimeout(t);
  }, [mode]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const start = () => {
    if (mode !== "idle") return;
    setMode("holding");
    timer.current = setTimeout(() => setMode("done"), 1000);
  };
  const stop = () => {
    if (mode !== "holding") return;
    if (timer.current) clearTimeout(timer.current);
    setMode("idle");
  };
  return (
    <button
      type="button"
      className={`${s.hold} ${mode === "holding" ? s.holding : ""} ${mode === "done" ? s.held : ""}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") stop(); }}
      aria-label={mode === "done" ? HOME.paying.done : `${HOME.paying.hold} (demo, nothing is sent)`}
    >
      <span className={s.holdLabel}>
        {mode === "done" ? (
          <>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
            {HOME.paying.done}
          </>
        ) : HOME.paying.hold}
      </span>
    </button>
  );
}
