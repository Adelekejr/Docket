"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { TESTNET } from "@docket/client/config";
import { plainError } from "@/lib/errors";
import { formatXlm, shortKey } from "@/lib/format";
import type { PrivyWallet } from "@/lib/privyContext";
import { checkAmount, isWithdrawDestination, withdraw, type WalletFigures } from "@/lib/withdraw";
import { buttonClass } from "../ui/button";
import { AddressBox } from "../ui/Copy";
import { Skeleton } from "../ui/States";
import { PRIVY_TEXT } from "./text";
import w from "./wallet.module.css";

/** The email or passkey wallet: address, Testnet XLM balance, Fund on Testnet, Withdraw and Sign out. */
export function WalletPanel({ privy, address, onClose }: { privy: PrivyWallet; address: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { balance, state } = privy;
  const figures = balance.status === "ready" ? balance.figures : undefined;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={w.dialog}
      aria-labelledby="wallet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className={w.body}>
        <div className={w.head}>
          <div>
            <span className="label">Email or passkey wallet · Testnet</span>
            <h2 id="wallet-title">Your wallet</h2>
          </div>
          <button type="button" className={w.close} onClick={() => dialog.current?.close()} aria-label="Close the wallet">
            ×
          </button>
        </div>
        <AddressBox value={address} label="Copy your wallet address" />
        <div className={w.balance} aria-live="polite">
          <span className="label">Testnet XLM</span>
          {balance.status === "loading" ? (
            <Skeleton w="60%" h={36} style={{ opacity: 0.2, marginTop: 8 }} />
          ) : balance.status === "error" ? (
            <p className={w.balanceNote}>{balance.error}</p>
          ) : figures ? (
            <>
              <p className={w.amount}>
                {formatXlm(figures.balance)} <small>XLM</small>
              </p>
              <p className={w.balanceNote}>
                {formatXlm(figures.spendable)} XLM can be sent. {formatXlm(figures.minimum)} XLM stays as the account's minimum balance.
              </p>
            </>
          ) : (
            <>
              <p className={w.amount}>
                0.00 <small>XLM</small>
              </p>
              <p className={w.balanceNote}>Not funded yet. Fund it on Testnet to pay or send.</p>
            </>
          )}
        </div>
        <WalletStatus privy={privy} />
        <div className={w.buttons}>
          <button
            type="button"
            className={buttonClass(figures === null ? "teal" : "line")}
            disabled={figures !== null || state.status === "Funding"}
            onClick={() => void privy.fundWallet()}
          >
            Fund on Testnet
          </button>
          {balance.status === "error" ? (
            <button type="button" className={buttonClass("line")} onClick={privy.refreshBalance}>
              Read the balance again
            </button>
          ) : null}
        </div>
        {figures ? (
          <p className={w.note}>Friendbot funds a new Testnet account once. This one is already funded.</p>
        ) : null}
        {figures ? <Withdraw privy={privy} address={address} figures={figures} /> : null}
        <div className={w.foot}>
          <p className={w.note}>Held through Privy. Docket never sees the key.</p>
          <button
            type="button"
            className={w.signOut}
            onClick={() => {
              privy.signOut();
              dialog.current?.close();
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </dialog>
  );
}

function WalletStatus({ privy }: { privy: PrivyWallet }) {
  const { status, error } = privy.state;
  if (status === "Funding" || status === "Signing")
    return (
      <p className={w.status} role="status">
        {PRIVY_TEXT[status]}
      </p>
    );
  if (status === "Declined" || status === "Error")
    return (
      <div className={w.status} role="alert">
        <span className={w.error} style={{ flex: 1 }}>
          {status === "Error" ? error : PRIVY_TEXT.Declined}
        </span>
        {status === "Error" ? (
          <button type="button" className={buttonClass("line", "small")} onClick={privy.retry}>
            Try again
          </button>
        ) : null}
      </div>
    );
  return null;
}

type Step = { kind: "edit" } | { kind: "confirm"; to: string; stroops: bigint } | { kind: "sending" } | { kind: "sent"; hash: string };

/** A classic Testnet XLM payment to a plain G address, never more than the wallet can spend, confirmed before signing. */
function Withdraw({ privy, address, figures }: { privy: PrivyWallet; address: string; figures: WalletFigures }) {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<Step>({ kind: "edit" });
  const [error, setError] = useState<string | null>(null);

  const review = (e: FormEvent) => {
    e.preventDefault();
    const destination = to.trim();
    if (!isWithdrawDestination(destination)) {
      setError("Enter a Stellar account address that starts with G. Contract (C), muxed (M) and W addresses are not accepted.");
      return;
    }
    if (destination === address) {
      setError("That is this wallet's own address.");
      return;
    }
    const checked = checkAmount(amount, figures.spendable);
    if (!checked.ok) {
      setError(checked.reason);
      return;
    }
    setError(null);
    setStep({ kind: "confirm", to: destination, stroops: checked.stroops });
  };

  const send = async (destination: string, stroops: bigint) => {
    if (!privy.signer) return;
    setStep({ kind: "sending" });
    try {
      const hash = await withdraw(privy.signer, destination, stroops);
      setStep({ kind: "sent", hash });
      setTo("");
      setAmount("");
    } catch (failure) {
      setError(plainError(failure));
      setStep({ kind: "edit" });
    } finally {
      privy.refreshBalance();
    }
  };

  if (step.kind === "sent")
    return (
      <div className={w.section} role="status">
        <span className="label">Withdraw</span>
        <p className={w.ok}>
          Sent.{" "}
          <a href={`${TESTNET.explorerUrl}/tx/${step.hash}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
            View transaction {shortKey(step.hash, 6, 6)} ↗
          </a>
        </p>
        <button type="button" className={buttonClass("line", "small")} onClick={() => setStep({ kind: "edit" })}>
          Send more
        </button>
      </div>
    );

  if (step.kind === "confirm" || step.kind === "sending") {
    const pending = step.kind === "sending";
    const shown = step.kind === "confirm" ? step : null;
    return (
      <div className={w.section}>
        <span className="label">Withdraw · check before you sign</span>
        {shown ? (
          <div className={w.confirm}>
            <span>You are sending</span>
            <b>{formatXlm(shown.stroops)} XLM</b>
            <span>to</span>
            <span className={w.full}>{shown.to}</span>
            <span className={w.note}>Network fee: {formatXlm(figures.fee)} XLM. Stellar Testnet. Testnet XLM has no real value.</span>
          </div>
        ) : (
          <p className={w.status} role="status">
            {privy.state.status === "Signing" ? PRIVY_TEXT.Signing : "Sending the payment to Stellar Testnet."}
          </p>
        )}
        <div className={w.buttons}>
          <button type="button" className={buttonClass("ink")} disabled={pending} onClick={() => shown && void send(shown.to, shown.stroops)}>
            Confirm and send
          </button>
          <button type="button" className={buttonClass("line")} disabled={pending} onClick={() => setStep({ kind: "edit" })}>
            Back
          </button>
        </div>
      </div>
    );
  }

  const nothing = figures.spendable === 0n;
  return (
    <form className={w.section} onSubmit={review} noValidate>
      <span className="label">Withdraw</span>
      <label className={w.field}>
        Send to (G… address)
        <input className={`${w.input} ${w.mono}`} value={to} onChange={(e) => setTo(e.target.value)} autoComplete="off" spellCheck={false} placeholder="G…" disabled={nothing} />
      </label>
      <label className={w.field}>
        Amount in XLM
        <span className={w.amountRow}>
          <input className={w.input} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" disabled={nothing} />
          <button type="button" className={buttonClass("soft")} disabled={nothing} onClick={() => setAmount(formatXlm(figures.spendable).replace(/,/g, ""))}>
            Max
          </button>
        </span>
      </label>
      <p className={w.note}>{nothing ? "Nothing can be sent yet: the balance is at the account's minimum." : `Up to ${formatXlm(figures.spendable)} XLM.`}</p>
      {error ? (
        <p className={w.error} role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className={buttonClass("ink")} disabled={nothing}>
        Review
      </button>
    </form>
  );
}
