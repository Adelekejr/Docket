"use client";

import { useSession } from "@/lib/session";
import { buttonClass } from "../ui/button";
import d from "./dash.module.css";

const JUDGE_STEPS = [
  ["Funding", "Get test XLM from Friendbot"],
  ["Deploying", "Deploy your own Docket contract"],
  ["Ready", "Create invoices"],
] as const;
const ORDER = ["Idle", "Funding", "Deploying", "Ready"];

/** Starts Judge Mode: a temporary Testnet merchant with its own contract. */
export function JudgeCard() {
  const { judge, startJudge, retryJudge } = useSession();
  const busy = judge.status === "Funding" || judge.status === "Deploying";
  return (
    <section className={`${d.card} ${d.onbCard} ${d.onbInk}`} aria-labelledby="judge-title">
      <span className="label" style={{ color: "var(--teal-on-dark)" }}>Judge Mode</span>
      <h2 id="judge-title">Try it with a temporary Testnet wallet</h2>
      <p>Docket makes a fresh Testnet key, funds it from Friendbot and deploys your own contract. Nothing to install.</p>
      <p className={d.note}>Temporary Testnet wallet. It disappears when you close this tab.</p>
      <div className={d.stepper} aria-live="polite">
        {JUDGE_STEPS.map(([status, text]) => (
          <div key={status} data-on={ORDER.indexOf(judge.status) >= ORDER.indexOf(status)}>
            <i aria-hidden="true" />{text}{judge.status === status && busy ? "…" : ""}
          </div>
        ))}
      </div>
      {judge.status === "Error" ? (
        <>
          <p className={`${d.result} ${d.resultBad}`} role="alert">{judge.error}</p>
          <button type="button" className={buttonClass("teal")} onClick={retryJudge}>Try again</button>
        </>
      ) : (
        <button type="button" className={buttonClass("teal")} onClick={startJudge} disabled={busy} aria-disabled={busy}>
          {busy ? "Setting up…" : "Start Judge Mode"}
        </button>
      )}
    </section>
  );
}
