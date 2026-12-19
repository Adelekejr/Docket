"use client";

import { useState } from "react";
import { usePrivyWallet } from "@/lib/privyContext";
import { useSession } from "@/lib/session";
import { shortKey } from "@/lib/format";
import { buttonClass } from "../ui/button";
import { PrivySignIn } from "../wallet/PrivySignIn";
import { WalletButton } from "../wallet/WalletButton";
import { ActionResult } from "./ActionResult";
import { JudgeCard } from "./JudgeCard";
import d from "./dash.module.css";

const WALLET_TEXT: Record<string, [string, string]> = {
  Detecting: ["Looking for Freighter…", ""],
  NoWallet: ["No Freighter (now Varial) browser extension found. It works in desktop Chrome, Brave, Edge and Firefox. On a phone, use Judge Mode or the email wallet.", ""],
  Locked: ["Freighter is locked or has not allowed this site yet.", "Open Freighter, unlock it, then Connect."],
  WrongNetwork: ["Freighter is on another network. Docket runs on Testnet only.", "Switch Freighter to Testnet, then Connect."],
  Connected: ["Connected.", ""],
  Signing: ["Check Freighter to approve the transaction.", ""],
  Declined: ["You declined the signature. Nothing was sent.", "Try again."],
  Error: ["Freighter reported an error.", "Try again."],
};

/** Shown until there is a merchant: Judge Mode (temporary key), or your own account through Freighter or an email or passkey wallet. */
export function Onboarding() {
  const { wallet, needsContract, lookup, action, connectFreighter, deployContract, useExistingContract } = useSession();
  const privyAddress = usePrivyWallet()?.state.address ?? null;
  const [existing, setExisting] = useState("");
  const [walletLine, walletNext] = WALLET_TEXT[wallet.status]!;
  const signedIn = Boolean(privyAddress) || wallet.status === "Connected";
  return (
    <div className={d.onb}>
      <JudgeCard />
      <section className={`${d.card} ${d.onbCard}`} aria-labelledby="freighter-title">
        <span className="label">Your own account</span>
        <h2 id="freighter-title">{privyAddress ? "Use your email or passkey wallet" : "Use Freighter"}</h2>
        <p className="muted">Sign with your own Testnet account. Docket deploys one contract for you, owned by that account.{privyAddress ? "" : " Freighter (now called Varial) is a desktop browser extension."}</p>
        {privyAddress ? (
          <div className="muted" style={{ marginTop: "auto" }}>
            <p style={{ color: "var(--ink)", fontWeight: 600 }}>
              Signed in as <WalletButton look="inline" />
            </p>
            <p>Email or passkey wallet, held through Privy. Open it to see the balance or fund it on Testnet.</p>
          </div>
        ) : (
          <div className="muted" role="status" style={{ marginTop: "auto" }}>
            <p style={{ color: "var(--ink)", fontWeight: 600 }}>
              {wallet.status === "Connected" && wallet.address ? `Connected as ${shortKey(wallet.address, 6, 6)}` : walletLine}
            </p>
            {walletNext ? <p>{walletNext}</p> : null}
          </div>
        )}
        {signedIn && needsContract && lookup.status === "Looking" ? (
          <p className="muted" role="status">Looking for your contract on Testnet…</p>
        ) : signedIn && needsContract ? (
          <>
            {lookup.status === "Failed" ? <p className="muted" role="status">Could not look up your contract.</p> : null}
            <button type="button" className={buttonClass("ink")} onClick={() => void deployContract()} disabled={action?.status === "pending"}>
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
        ) : privyAddress ? null : wallet.status === "NoWallet" ? (
          <div style={{ display: "grid", gap: 8 }}>
            <a className={buttonClass("line")} href="https://chromewebstore.google.com/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk" target="_blank" rel="noopener noreferrer">
              Get the extension (Chrome, Brave, Edge)
            </a>
            <a className={buttonClass("line")} href="https://addons.mozilla.org/en-US/firefox/addon/freighter/" target="_blank" rel="noopener noreferrer">
              Get the extension (Firefox)
            </a>
          </div>
        ) : wallet.status !== "Connected" ? (
          <button type="button" className={buttonClass("ink")} onClick={connectFreighter} disabled={wallet.status === "Detecting" || wallet.status === "Signing"}>
            Connect Freighter
          </button>
        ) : null}
        <PrivySignIn variant="line" />
      </section>
    </div>
  );
}
