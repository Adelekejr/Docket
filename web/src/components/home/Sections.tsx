import Link from "next/link";
import { HOME } from "@/content/home";
import { AddressBox } from "../ui/Copy";
import { Wordmark } from "../ui/Logo";
import { StatusPill } from "../ui/Pill";
import { Reveal } from "../ui/Reveal";
import { HoldToPay } from "./HoldToPay";
import { Ledger } from "./Ledger";
import { Proof } from "./Proof";
import { States } from "./States";
import s from "./home.module.css";

export function HowItWorks() {
  const h = HOME.how;
  return (
    <section id="how" aria-labelledby="how-title">
      <Reveal className={s.secHead}>
        <p className="label">{h.kicker}</p>
        <h2 id="how-title">{h.title}</h2>
        <p>{h.lede}</p>
      </Reveal>
      <Reveal className={s.bento}>
        <div className={`${s.card} ${s.pad} ${s.s12}`}>
          <h3 className={s.cardTitle}>{h.cardTitle}</h3>
          <p className={s.cardBody}>{h.cardBody}</p>
          <Ledger />
          <p style={{ marginTop: 16 }}><span className={s.example}>{HOME.heroCard.example}</span></p>
        </div>
        <div id="states" className={`${s.ink} ${s.pad} ${s.s7}`}>
          <h3 className={s.cardTitle}>{HOME.states.title}</h3>
          <p className={s.cardBody}>{HOME.states.body}</p>
          <States />
        </div>
        <div id="proof" className={`${s.card} ${s.lift} ${s.pad} ${s.s5}`}>
          <h3 className={s.cardTitle}>{HOME.proof.title}</h3>
          <p className={s.cardBody}>{HOME.proof.body}</p>
          <Proof />
        </div>
        <div id="paying" className={`${s.card} ${s.lift} ${s.pad} ${s.s6}`}>
          <h3 className={s.cardTitle}>{HOME.paying.title}</h3>
          <p className={s.cardBody}>{HOME.paying.body}</p>
          <ol className={`${s.steps} ${s.pushDown}`}>
            {HOME.paying.steps.map(([b, rest], i) => (
              <li key={b}>
                <span className="mono">{String(i + 1).padStart(2, "0")}</span>
                <span><b>{b}</b> <span className="muted">{rest}</span></span>
              </li>
            ))}
          </ol>
        </div>
        <div className={`${s.card} ${s.phoneWrap} ${s.s6}`}>
          <div className={s.phone} role="group" aria-label="Pay page preview with example data">
            <div className={s.phoneIn}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="label">{HOME.heroCard.invoice}</span>
                <StatusPill state="Open" />
              </div>
              <div className={s.amt} style={{ fontSize: 40, margin: "16px 0 4px" }}>{HOME.heroCard.amount} <small>XLM</small></div>
              <p className="muted" style={{ fontSize: 14, marginBottom: 14 }}>{HOME.heroCard.client}</p>
              <AddressBox value={HOME.heroCard.address} label="Copy invoice address" />
              <HoldToPay />
              <p className={s.example} style={{ marginTop: 12, justifyContent: "center", width: "100%" }}>{HOME.heroCard.example}</p>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export function Footer() {
  return (
    <footer className={`${s.card} ${s.footer}`}>
      <Wordmark id="footer-mark" size={16} />
      <nav className={s.footerLinks} aria-label="More">
        <Link href="/judge">Walkthrough</Link>
        <Link href="/proof">Proof on Testnet</Link>
        <Link href="/app">Dashboard</Link>
      </nav>
      <span>{HOME.footer}</span>
    </footer>
  );
}
