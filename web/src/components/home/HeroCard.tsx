"use client";

import { useEffect, useState } from "react";
import { HOME } from "@/content/home";
import { useLive } from "@/lib/hooks";
import { Mark } from "../ui/Logo";
import { SwapPill } from "../ui/Pill";
import { RollingNumber } from "../ui/RollingNumber";
import s from "./home.module.css";

/** One 9.6 s loop: the invoice builds, an address types out, a payment arrives, is booked, and the invoice is Paid. */
const STEPS = [0, 300, 800, 3000, 3700, 5000, 8600] as const;
const LOOP = 9600;
const SETTLED = 5;
/** The 69-character address wraps only between three equal groups, so no line ends with a lone character. */
const GROUP = 23;
const ADDRESS_GROUPS = HOME.heroCard.address.match(new RegExp(`.{1,${GROUP}}`, "g")) ?? [];

export function HeroCard() {
  const { ref, live, reduced } = useLive<HTMLDivElement>();
  const [phase, setPhase] = useState(0);
  const shown = reduced ? SETTLED : phase;
  const c = HOME.heroCard;

  useEffect(() => {
    if (!live) return;
    const start = performance.now() - (STEPS[phase] ?? 0);
    const timers = STEPS.map((at, i) => (i > phase ? setTimeout(() => setPhase(i), at - (performance.now() - start)) : 0));
    timers.push(setTimeout(() => setPhase(0), LOOP - (performance.now() - start)));
    return () => timers.forEach(clearTimeout);
    // phase is read once when the loop (re)starts; later changes come from the timers themselves.
  }, [live, phase === 0]);

  const typing = shown >= 2;
  const received = shown >= 4;
  const booked = shown >= 5;
  return (
    <div ref={ref} className={`${s.card} ${s.hcard}`} role="img" aria-label="Illustration with example data: an invoice for 250.00 XLM receives a payment and becomes Paid.">
      <div className={`${s.fade} ${shown === 6 ? s.faded : ""}`} aria-hidden="true">
        <div className={s.hcTop}>
          <span className={s.hcInv}>
            <Mark id="hero-mark" size={26} build={shown < 1} />
            {c.invoice}
          </span>
          <SwapPill state={booked ? "Paid" : "Open"} />
        </div>
        <p className="muted" style={{ fontSize: 14, margin: "18px 0 6px" }}>{c.client}</p>
        <div className={s.amt}>
          {c.amount} <small>XLM</small>
        </div>
        <div className={s.tile} style={{ marginTop: 18 }}>
          <p className="label" style={{ marginBottom: 6 }}>Invoice address</p>
          <p className={`${s.typed} ${typing ? s.typedOn : ""}`}>
            {ADDRESS_GROUPS.map((group, g) => (
              <span key={g} className={s.typedGroup}>
                {group.split("").map((ch, i) => (
                  <span key={i} style={{ transitionDelay: typing && !reduced ? `${(g * GROUP + i) * 26}ms` : "0ms" }}>{ch}</span>
                ))}
              </span>
            ))}
            {typing && shown < 3 && !reduced ? <i className={s.caret} /> : null}
          </p>
        </div>
        <div className={s.recRow}>
          <span className="label">Received</span>
          <span className="mono">
            <RollingNumber value={received ? c.amount : "0.00"} /> / {c.amount}
          </span>
          <span className={`${s.chip} ${shown === 3 ? s.chipIn : ""} ${shown >= 4 ? s.chipGone : ""}`}>{c.arriving}</span>
        </div>
        <div className={s.bar} style={{ ["--p" as string]: received ? 1 : 0 }}>
          <i />
        </div>
        <div className={s.checks}>
          <div className={`${s.check} ${received ? s.checkOn : ""}`}><b />{c.received}</div>
          <div className={`${s.check} ${booked ? s.checkOn : ""}`}><b />{c.booked}</div>
        </div>
        <div className={s.hcFoot}>
          <span className={s.example}>{c.example}</span>
        </div>
        <span className={`${s.stamp} ${booked ? s.stampOn : ""}`}>{c.booked}</span>
      </div>
    </div>
  );
}
