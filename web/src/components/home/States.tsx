"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { HOME } from "@/content/home";
import { useLive } from "@/lib/hooks";
import s from "./home.module.css";

const ITEMS = HOME.states.items;

/** The seven states: a sliding highlight steps through them while visible, until the visitor takes over. */
export function States() {
  const { ref, live } = useLive<HTMLDivElement>();
  const [active, setActive] = useState(2);
  const [pinned, setPinned] = useState(false);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = tiles.current[active];
      if (el) setBox({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  useEffect(() => {
    if (!live || pinned) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % ITEMS.length), 2600);
    return () => clearTimeout(t);
  }, [live, pinned, active]);

  const choose = (i: number) => {
    setPinned(true);
    setActive((i + ITEMS.length) % ITEMS.length);
    tiles.current[(i + ITEMS.length) % ITEMS.length]?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") choose(active + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") choose(active - 1);
    else return;
    e.preventDefault();
  };
  const [name, text] = ITEMS[active]!;
  return (
    <div ref={ref}>
      <div className={s.sgrid} role="tablist" aria-label="Invoice states" onKeyDown={onKey}>
        {box ? (
          <span
            className={s.hl}
            aria-hidden="true"
            style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }}
          />
        ) : null}
        {ITEMS.map(([label], i) => (
          <button
            key={label}
            ref={(el) => { tiles.current[i] = el; }}
            role="tab"
            id={`state-tab-${i}`}
            aria-selected={i === active}
            aria-controls="state-panel"
            tabIndex={i === active ? 0 : -1}
            className={`${s.st} ${i === active ? s.stOn : ""}`}
            onClick={() => choose(i)}
          >
            <small>{String(i + 1).padStart(2, "0")}</small>
            {label}
          </button>
        ))}
      </div>
      <p className={s.hint}>{HOME.states.hint}</p>
      <div id="state-panel" role="tabpanel" aria-labelledby={`state-tab-${active}`} className={s.sdesc}>
        <p key={active} className={s.sdescText}>
          <b>{name}.</b> {text}
        </p>
      </div>
    </div>
  );
}
