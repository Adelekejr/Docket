"use client";

import { HOME } from "@/content/home";
import { useInView } from "@/lib/hooks";
import { shortKey } from "@/lib/format";
import { CopyButton } from "../ui/Copy";
import s from "./home.module.css";

const ROWS = [
  ["Tx", shortKey(HOME.proof.hash, 4, 4)],
  ["Ledger", "1,284,907"],
  ["From", "GD7Q…M3KA"],
  ["Amount", "150.00 XLM"],
  ["Invoice", "INV-0142"],
] as const;

export function Proof() {
  const { ref, inView } = useInView<HTMLDivElement>({ once: true });
  const p = HOME.proof;
  return (
    <div ref={ref} className={`${s.pushDown} ${inView ? s.ticksOn : ""}`}>
      <div className={s.pair}>
        <div className={s.pp}>
          <h4 className="label">{p.chain}</h4>
          {ROWS.map(([k, v]) => (
            <div key={k} className={s.pr}>
              <span className="label">{k === "Invoice" ? "to_muxed_id" : k}</span>
              <span className="mono">{k === "Invoice" ? "142" : v}</span>
            </div>
          ))}
        </div>
        <div className={s.pp}>
          <h4 className="label">{p.booking}</h4>
          {ROWS.map(([k, v], i) => (
            <div key={k} className={s.pr}>
              <span className="mono">{v}</span>
              <i className={s.tick} style={{ ["--i" as string]: i }} aria-label="matches" />
            </div>
          ))}
        </div>
      </div>
      <div className={s.match}>
        <b><i className={s.tick} style={{ ["--i" as string]: ROWS.length }} aria-hidden="true" />{p.verdict}</b>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className={s.example}>{HOME.heroCard.example}</span>
          <CopyButton text={p.hash} label={p.copy} />
        </span>
      </div>
    </div>
  );
}
