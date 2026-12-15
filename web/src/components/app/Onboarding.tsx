"use client";

import { useState } from "react";
import { useSession } from "@/lib/session";
import { shortKey } from "@/lib/format";
import { buttonClass } from "../ui/button";
import { ActionResult } from "./ActionResult";
import d from "./dash.module.css";

const JUDGE_STEPS = [
  ["Funding", "Get test XLM from Friendbot"],
  ["Deploying", "Deploy your own Docket contract"],
  ["Ready", "Create invoices"],
] as const;

const WALLET_TEXT: Record<string, [string, string]> = {
  Detecting: ["Looking for Freighter…", ""],
  NoWallet: ["Freighter is not installed in this browser.", "Install Freighter, or use Judge Mode."],
  Locked: ["Freighter is locked or has not allowed this site yet.", "Open Freighter, unlock it, then Connect."],
  WrongNetwork: ["Freighter is on another network. Docket runs on Testnet only.", "Switch Freighter to Testnet, then Connect."],
  Connected: ["Connected.", ""],
  Signing: ["Check Freighter to approve the transaction.", ""],
  Declined: ["You declined the signature. Nothing was sent.", "Try again."],
  Error: ["Freighter reported an error.", "Try again."],
};

/** Shown until there is a merchant: Judge Mode (temporary key) or Freighter (your own account). */
export function Onboarding() {
  const { judge, wallet, needsContract, action, startJudge, retryJudge, connectFreighter, deployWithFreighter, useExistingContract } = useSession();
  const [existing, setExisting] = useState("");
  const order = ["Idle", "Funding", "Deploying", "Ready"];
  const busy = judge.status === "Funding" || judge.status === "Deploying";
  const [walletLine, walletNext] = WALLET_TEXT[wallet.status]!;
  return (
    <div className={d.onb}>
      <section className={`${d.card} ${d.onbCard} ${d.onbInk}`} aria-labelledby="judge-title">
        <span className="label" style={{ color: "var(--teal-on-dark)" }}>Judge Mode</span>
        <h2 id="judge-title">Try it with a temporary Testnet wallet</h2>
        <p>Docket makes a fresh Testnet key, funds it from Friendbot and deploys your own contract. Nothing to install.</p>
        <p className={d.note}>Temporary Testnet wallet. It disappears when you close this tab.</p>
        <div className={d.stepper} aria-live="polite">
          {JUDGE_STEPS.map(([status, text]) => (
            <div key={status} data-on={order.indexOf(judge.status) >= order.indexOf(status)}>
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
      <section className={`${d.card} ${d.onbCard}`} aria-labelledby="freighter-title">
        <span className="label">Your own account</span>
        <h2 id="freighter-title">Use Freighter</h2>
        <p className="muted">Sign with your own Testnet account. Docket deploys one contract for you, owned by that account.</p>
        <div className="muted" role="status" style={{ marginTop: "auto" }}>
          <p style={{ color: "var(--ink)", fontWeight: 600 }}>
            {wallet.status === "Connected" && wallet.address ? `Connected as ${shortKey(wallet.address, 6, 6)}` : walletLine}
          </p>
          {walletNext ? <p>{walletNext}</p> : null}
        </div>
        {wallet.status === "Connected" && needsContract ? (
          <>
            <button type="button" className={buttonClass("ink")} onClick={() => void deployWithFreighter()} disabled={action?.status === "pending"}>
              Deploy my Docket contract
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void useExistingContract(existing.trim());
              }}
              style={{ display: "flex", gap: 8 }}
            >
              <label className="sr-only" htmlFor="existing">Existing contract ID</label>
              <input id="existing" className={`${d.input} ${d.inputMono}`} placeholder="Or paste your contract ID (C…)" value={existing} onChange={(e) => setExisting(e.target.value)} />
              <button type="submit" className={buttonClass("soft")} disabled={!existing.trim()}>Use</button>
            </form>
            <ActionResult only={["deploy", "attach"]} />
          </>
        ) : wallet.status === "NoWallet" ? (
          <a className={buttonClass("line")} href="https://www.freighter.app/" target="_blank" rel="noreferrer">Get Freighter</a>
        ) : wallet.status !== "Connected" ? (
          <button type="button" className={buttonClass("ink")} onClick={connectFreighter} disabled={wallet.status === "Detecting" || wallet.status === "Signing"}>
            Connect Freighter
          </button>
        ) : null}
      </section>
    </div>
  );
}
