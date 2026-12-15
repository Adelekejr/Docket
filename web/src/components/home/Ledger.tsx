"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { State } from "@docket/client/contract";
import { HOME } from "@/content/home";
import { useLive } from "@/lib/hooks";
import { Mark } from "../ui/Logo";
import { SwapPill } from "../ui/Pill";
import { RollingNumber } from "../ui/RollingNumber";
import s from "./home.module.css";

interface Row {
  client: string;
  wid: string;
  due: string;
  start: [State, string];
  end: [State, string];
  chip: string | null;
}

const ROWS: Row[] = [
  { client: "Lumen Bakery Co.", wid: "W…AAAB", due: "80.00", start: ["Open", "0.00"], end: ["Paid", "80.00"], chip: "+80.00" },
  { client: "Mira Kovač", wid: "W…AAAC", due: "120.00", start: ["Open", "0.00"], end: ["Paid", "120.00"], chip: "+120.00" },
  { client: "Northwind Print", wid: "W…AAAD", due: "400.00", start: ["Paid", "400.00"], end: ["Settled", "400.00"], chip: null },
  { client: "Tavi Rentals", wid: "W…AAAE", due: "1,200.00", start: ["Open", "0.00"], end: ["PartiallyPaid", "600.00"], chip: "+600.00" },
  { client: "Halden & Oak Studio", wid: "W…AAAF", due: "250.00", start: ["Open", "0.00"], end: ["Paid", "250.00"], chip: "+250.00" },
];
const BEAT = 1700;

interface Geometry {
  paths: string[];
  ends: { x: number; y: number }[];
  start: { x: number; y: number };
}

/** A contract box sends each payment along its route to the right invoice row. */
export function Ledger() {
  const { ref, live, reduced } = useLive<HTMLDivElement>();
  const [done, setDone] = useState(-1);
  const [flying, setFlying] = useState<number | null>(null);
  const [geo, setGeo] = useState<Geometry | null>(null);
  const nodeRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shownDone = reduced ? ROWS.length - 1 : done;

  useLayoutEffect(() => {
    const measure = () => {
      const box = ref.current?.getBoundingClientRect();
      const node = nodeRef.current?.getBoundingClientRect();
      if (!box || !node) return;
      const start = { x: node.right - box.left, y: node.top + node.height / 2 - box.top };
      const ends = rowRefs.current.map((r) => {
        const b = r!.getBoundingClientRect();
        return { x: b.left - box.left, y: b.top + b.height / 2 - box.top };
      });
      const paths = ends.map((e) => {
        const mid = (start.x + e.x) / 2;
        return `M${start.x} ${start.y} C${mid} ${start.y} ${mid} ${e.y} ${e.x} ${e.y}`;
      });
      setGeo({ paths, ends, start });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);

  useEffect(() => {
    if (!live || flying !== null) return;
    const t = setTimeout(
      () => {
        const next = done + 1;
        if (next > ROWS.length) setDone(-1);
        else if (next < ROWS.length && ROWS[next]!.chip) setFlying(next);
        else setDone(next);
      },
      done === ROWS.length ? BEAT * 2 : BEAT,
    );
    return () => clearTimeout(t);
  }, [live, done, flying]);

  useEffect(() => {
    if (flying === null) return;
    const t = setTimeout(() => {
      setDone(flying);
      setFlying(null);
    }, 900);
    return () => clearTimeout(t);
  }, [flying]);

  const target = flying !== null && geo ? geo.ends[flying] : null;
  return (
    <div ref={ref} className={s.ledger}>
      <div ref={nodeRef} className={s.cnode}>
        <Mark dark id="ledger-mark" size={28} />
        <b>{HOME.how.contract}</b>
        <span className="mono">{HOME.how.contractId}</span>
      </div>
      {geo ? (
        <svg className={s.routes} aria-hidden="true">
          {geo.paths.map((d, i) => <path key={i} d={d} data-on={i <= shownDone || flying === i} />)}
          {geo.ends.map((e, i) => <circle key={i} cx={e.x} cy={e.y} r="4" data-on={i <= shownDone || flying === i} />)}
        </svg>
      ) : null}
      {geo ? (
        <span
          aria-hidden="true"
          className={`${s.flyChip} ${target ? s.flyChipGo : ""}`}
          style={{
            ["--x0" as string]: `${geo.start.x}px`,
            ["--y0" as string]: `${geo.start.y - 14}px`,
            ["--x1" as string]: `${(target?.x ?? geo.start.x) + 16}px`,
            ["--y1" as string]: `${(target?.y ?? geo.start.y) - 14}px`,
          }}
        >
          {flying !== null ? ROWS[flying]!.chip : ""}
        </span>
      ) : null}
      <div className={s.rows}>
        {ROWS.map((r, i) => {
          const [state, paid] = i <= shownDone ? r.end : r.start;
          return (
            <div key={r.client} ref={(el) => { rowRefs.current[i] = el; }} className={`${s.lrow} ${i === shownDone && !reduced ? s.lrowFlash : ""}`}>
              <span className={s.wid}>{r.wid}</span>
              <span>{r.client}</span>
              <SwapPill state={state} />
              <span className={s.num}><RollingNumber value={paid} />&nbsp;/ {r.due}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
