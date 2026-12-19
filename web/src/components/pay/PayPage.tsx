"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { invoiceAddress, invoiceLabel } from "@docket/client/address";
import { TESTNET } from "@docket/client/config";
import type { Booking, Invoice } from "@docket/client/contract";
import { recordedPayments } from "@docket/client/events";
import { rpcServer } from "@docket/client/tx";
import { Wordmark } from "@/components/ui/Logo";
import { buttonClass } from "@/components/ui/button";
import { AddressBox, CopyButton } from "@/components/ui/Copy";
import { StatusPill } from "@/components/ui/Pill";
import { Qr } from "@/components/ui/Qr";
import { RollingNumber } from "@/components/ui/RollingNumber";
import { Notice, Skeleton } from "@/components/ui/States";
import { PrivySignIn } from "@/components/wallet/PrivySignIn";
import { PRIVY_TEXT } from "@/components/wallet/text";
import { WalletButton } from "@/components/wallet/WalletButton";
import { NO_TESTNET_XLM } from "@/lib/errors";
import { formatXlm, parseXlm, shortKey } from "@/lib/format";
import { useMounted } from "@/lib/hooks";
import { usePrivyWallet } from "@/lib/privyContext";
import { formatDateTime } from "@/lib/time";
import { usePayData } from "./usePayData";
import { usePayer } from "./usePayer";
import styles from "./pay.module.css";

const OTHER_WALLETS =
  "You can also send to this address from another wallet or exchange that supports it. Sending to this kind of address needs Freighter (now called Varial), a desktop browser extension, 5.52 or newer. Many wallets cannot do it yet. The merchant then has to book it.";

export function PayPage({ contractId, invoiceId }: { contractId: string; invoiceId: string }) {
  const id = BigInt(invoiceId);
  const { data, refresh, contract } = usePayData(contractId, id);
  const payer = usePayer(contract, id, refresh);

  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        <Link href="/" aria-label="Docket home">
          <Wordmark id="pay-logo" />
        </Link>
        <span className={styles.barEnd}>
          <WalletButton look="pill" />
          <span className={styles.chip}>
            <i aria-hidden="true" />
            Stellar Testnet
          </span>
        </span>
      </header>
      {data.status === "loading" ? <Loading /> : null}
      {data.status === "notFound" ? (
        <Centered title="Invoice not found">
          This contract has no invoice {invoiceLabel(id)}. Check the link with whoever sent it.
        </Centered>
      ) : null}
      {data.status === "unreadable" ? (
        <Centered title="This invoice cannot be read right now">
          {data.error} The record may also be archived and need a restore. Nothing is shown as paid or unpaid until it can be read.
          <button type="button" className={buttonClass("ink")} onClick={() => void refresh()}>
            Try again
          </button>
        </Centered>
      ) : null}
      {data.status === "ready" ? (
        <div className={styles.grid}>
          <Summary invoice={data.invoice} merchant={data.info.merchant} contractId={contractId} known={data.known} />
          <Actions
            invoice={data.invoice}
            bookings={data.bookings}
            unbooked={data.unbooked.reduce((sum, t) => sum + t.amount, 0n)}
            contractId={contractId}
            payer={payer}
          />
        </div>
      ) : null}
    </main>
  );
}

function Centered({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.center}>
      <h1>{title}</h1>
      <p className="muted">{children}</p>
    </section>
  );
}

function Loading() {
  return (
    <div className={styles.grid} aria-busy="true" aria-label="Loading the invoice">
      <div className={styles.ink}>
        <Skeleton w={120} h={14} style={{ opacity: 0.2 }} />
        <Skeleton w="70%" h={64} style={{ opacity: 0.2, margin: "28px 0 12px" }} />
        <Skeleton w="50%" h={14} style={{ opacity: 0.2 }} />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} h={14} style={{ opacity: 0.2, marginTop: 28 }} />
        ))}
      </div>
      <div className={styles.card}>
        <Skeleton w={140} h={14} />
        <Skeleton h={62} style={{ marginTop: 20, borderRadius: 16 }} />
        <Skeleton h={52} style={{ marginTop: 12, borderRadius: 14 }} />
        <Skeleton h={52} style={{ marginTop: 10, borderRadius: 14 }} />
        <Skeleton h={150} style={{ marginTop: 28, borderRadius: 16 }} />
      </div>
    </div>
  );
}

function Summary({ invoice, merchant, contractId, known }: { invoice: Invoice; merchant: string; contractId: string; known: boolean }) {
  const mounted = useMounted();
  const pct = invoice.due > 0n ? Number((invoice.paid * 1000n) / invoice.due) / 10 : 0;
  return (
    <section className={styles.ink} aria-label="Invoice">
      <div className={styles.top}>
        <span className="label">{invoiceLabel(invoice.id)}</span>
        <StatusPill state={invoice.state} />
      </div>
      <p className="label" style={{ marginTop: 26, color: "var(--on-ink-muted)" }}>
        Amount due
      </p>
      <p className={styles.amt}>
        {formatXlm(invoice.due)} <small>XLM</small>
      </p>
      <p style={{ fontSize: 15, color: "#e4e4e7" }}>
        <b style={{ color: "#fff" }}>{invoice.client}</b>
        {invoice.note ? ` · ${invoice.note}` : null}
      </p>
      <div className={styles.progress} aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.min(pct, 100) / 100})` }} />
      </div>
      <div className={styles.dl}>
        <div className={styles.row}>
          <span>Received</span>
          <span className="mono">
            <RollingNumber value={formatXlm(invoice.paid)} /> XLM
          </span>
        </div>
        <div className={styles.row}>
          <span>Due date</span>
          <span className="mono">{mounted ? formatDateTime(invoice.dueDate) : " "}</span>
        </div>
        <div className={styles.row}>
          <span>Merchant</span>
          <span className="mono">{shortKey(merchant, 6, 6)}</span>
        </div>
        <div className={styles.row}>
          <span>Contract</span>
          <a className="mono" href={`${TESTNET.explorerUrl}/contract/${contractId}`} target="_blank" rel="noreferrer">
            {shortKey(contractId, 6, 6)} ↗
          </a>
        </div>
      </div>
      {known ? null : (
        <p className={styles.warn} role="alert">
          This contract's code is not a known Docket version. Only pay if you trust whoever sent this link.
        </p>
      )}
      <div className={styles.foot}>
        <div className={styles.how}>
          <div>
            <b>Pay on this page</b>
            Your wallet signs and the contract moves the XLM and records it in one transaction: Recorded by contract.
          </div>
          <div>
            <b>Send to the address</b>
            The contract is not called. The merchant's dashboard books it once it lands: Booked by merchant.
          </div>
        </div>
        <p>Testnet XLM has no real value. Docket runs on Stellar Testnet only.</p>
      </div>
    </section>
  );
}

type Payer = ReturnType<typeof usePayer>;

function Actions(props: { invoice: Invoice; bookings: Booking[]; unbooked: bigint; contractId: string; payer: Payer }) {
  const { invoice, unbooked } = props;
  const mounted = useMounted();
  const now = BigInt(Math.floor(Date.now() / 1000));
  const open = invoice.state === "Open" || invoice.state === "PartiallyPaid";

  return (
    <section className={styles.card} aria-label="Payment">
      {unbooked > 0n ? (
        <p className={`${styles.status} ${styles.statusOk}`} role="status" style={{ marginTop: 0, marginBottom: 16 }}>
          Received on-chain (unbooked): {formatXlm(unbooked)} XLM sent to this invoice's address. The merchant has not booked it yet.
        </p>
      ) : null}
      {props.payer.flow.status === "Confirmed" ? <FlowStatus payer={props.payer} /> : null}
      {!mounted ? <Skeleton h={300} /> : open && now <= invoice.dueDate ? <CanPay {...props} /> : <Closed {...props} late={open} />}
    </section>
  );
}

function CanPay({ invoice, contractId, payer }: { invoice: Invoice; contractId: string; payer: Payer }) {
  const outstanding = invoice.due - invoice.paid;
  const [input, setInput] = useState(formatXlm(outstanding).replace(/,/g, ""));
  const amount = parseXlm(input);
  const { flow, wallet, testnetPayer } = payer;
  const busy = flow.status === "Funding" || flow.status === "Signing" || flow.status === "Submitting";
  const address = invoiceAddress(contractId, invoice.id);

  useEffect(() => setInput(formatXlm(outstanding).replace(/,/g, "")), [outstanding]);

  const lockedTo = invoice.payer;
  const testnetBlocked = lockedTo && testnetPayer !== lockedTo;
  const freighterBlocked = lockedTo && wallet.address && wallet.address !== lockedTo;

  const privy = usePrivyWallet();
  const freighterOn = wallet.status === "Connected" || wallet.status === "Signing" || wallet.status === "Declined";
  const privyAddress = privy?.state.address ?? null;
  const privyBlocked = lockedTo && privyAddress && privyAddress !== lockedTo;
  const privyOn = Boolean(privyAddress && privy?.signer);
  const freighterButton = (variant: "ink" | "line") => (
    <PayButton
      label={freighterOn ? "Pay with Freighter" : walletLabel(wallet.status)}
      variant={variant}
      disabled={busy || amount === null || Boolean(freighterBlocked) || wallet.status === "WrongNetwork" || wallet.status === "Detecting"}
      onClick={() => (wallet.address ? amount && void payer.payWithFreighter(amount) : void payer.connect())}
    />
  );
  const privyPay = (main: boolean) => <PrivyPay payer={payer} amount={amount} busy={busy} blocked={Boolean(privyBlocked)} main={main} />;
  const testnetButton = (
    <PayButton
      label="Testnet 1-Click Pay"
      variant="teal"
      disabled={busy || amount === null || Boolean(testnetBlocked)}
      onClick={() => amount && void payer.payWithTestnet(amount)}
    />
  );
  /** The order used when no wallet is detected: the Freighter button (or the NoWallet note) with Testnet 1-Click Pay. */
  const walletBlock = (variant: "ink" | "line") =>
    wallet.status === "NoWallet" ? (
      <>
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>{testnetButton}</div>
        <p className={styles.sub}>{walletHint("Connected", null, testnetPayer)}</p>
        <p className={styles.sub}>{NO_FREIGHTER}</p>
      </>
    ) : (
      <>
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          {freighterButton(variant)}
          {testnetButton}
        </div>
        <p className={styles.sub}>{walletHint(wallet.status, wallet.error, testnetPayer)}</p>
      </>
    );
  return (
    <>
      <div className={styles.top}>
        <span className="label">{invoice.paid > 0n ? "Pay the rest" : "Pay this invoice"}</span>
        <span className="label faint">Testnet XLM</span>
      </div>
      {invoice.paid > 0n ? (
        <p className="muted" style={{ fontSize: 14, marginTop: 12 }}>
          {formatXlm(invoice.paid)} of {formatXlm(invoice.due)} XLM received. Still outstanding: <b>{formatXlm(outstanding)} XLM</b>. You can pay the
          rest through this same invoice, or the merchant can send a new one.
        </p>
      ) : null}
      <label className={styles.amountField} style={{ marginTop: 16 }}>
        <span className="sr-only">Amount in XLM</span>
        <input inputMode="decimal" value={input} onChange={(e) => setInput(e.target.value)} disabled={busy} aria-invalid={amount === null} />
        <span>XLM</span>
      </label>
      {amount !== null && amount < outstanding ? (
        <p className={styles.sub} style={{ textAlign: "left" }}>
          This is less than the {formatXlm(outstanding)} XLM outstanding. The invoice stays open for the rest.
        </p>
      ) : null}
      {amount !== null && amount > outstanding ? (
        <p className={styles.sub} style={{ textAlign: "left" }}>
          This is {formatXlm(amount - outstanding)} XLM more than outstanding. The extra waits in the contract and can be refunded to you.
        </p>
      ) : null}
      {amount === null ? (
        <p className={styles.sub} style={{ textAlign: "left", color: "var(--danger)" }}>
          Enter an amount above 0 with at most 7 decimals.
        </p>
      ) : null}
      {lockedTo && (testnetBlocked || freighterBlocked || privyBlocked) ? (
        <p className={styles.warn}>
          This invoice's payer is {shortKey(lockedTo, 6, 6)}. Only that wallet can pay the rest.
        </p>
      ) : null}
      {freighterOn ? (
        <>
          <div style={{ display: "grid", gap: 10, marginTop: 16 }}>{freighterButton("ink")}</div>
          <span className={`label ${styles.others}`}>Other ways to pay</span>
          <div style={{ display: "grid", gap: 10, marginTop: 10 }}>{testnetButton}</div>
          <p className={styles.sub}>{walletHint(wallet.status, wallet.error, testnetPayer)}</p>
          {privyPay(false)}
        </>
      ) : privyOn ? (
        <>
          {privyPay(true)}
          <span className={`label ${styles.others}`}>Other ways to pay</span>
          {walletBlock("line")}
        </>
      ) : (
        <>
          {walletBlock("ink")}
          {privyPay(false)}
        </>
      )}
      {flow.status === "Confirmed" ? null : <FlowStatus payer={payer} />}
      <div className={styles.or}>
        <span className="label">Or send to the invoice address</span>
      </div>
      <div className={styles.qrRow}>
        <div className={styles.qr}>
          <Qr value={address} label={`QR code of the address for ${invoiceLabel(invoice.id)}`} />
        </div>
        <div style={{ minWidth: 0 }}>
          <AddressBox value={address} label="Copy the invoice address" />
          <p className="faint" style={{ fontSize: 12.5, marginTop: 10 }}>
            {OTHER_WALLETS}
          </p>
        </div>
      </div>
    </>
  );
}

/** Sign in with email or passkey, fund the new wallet on Testnet, then pay with it. Hidden without Privy. */
function PrivyPay({ payer, amount, busy, blocked, main }: { payer: Payer; amount: bigint | null; busy: boolean; blocked: boolean; main: boolean }) {
  const privy = usePrivyWallet();
  if (!privy) return null;
  const { state, balance, signer } = privy;
  if (!state.address || !signer)
    return (
      <div className={styles.privy}>
        <PrivySignIn variant="line" wide />
        <p className={styles.sub}>Or get a Testnet wallet with your email or a passkey, held through Privy.</p>
      </div>
    );
  const figures = balance.status === "ready" ? balance.figures : undefined;
  const short = amount !== null && figures ? amount > figures.spendable : false;
  const error = state.status === "Error" && payer.flow.status !== "Failed" ? state.error : null;
  return (
    <div className={styles.privy}>
      {figures === null ? (
        <button type="button" className={buttonClass(main ? "ink" : "line", "wide")} disabled={state.status === "Funding"} onClick={() => void privy.fundWallet()}>
          {state.status === "Funding" ? PRIVY_TEXT.Funding : "Fund on Testnet"}
        </button>
      ) : (
        <PayButton
          label="Pay with email or passkey wallet"
          variant={main ? "ink" : "line"}
          disabled={busy || amount === null || figures === undefined || short || blocked}
          onClick={() => amount && void payer.payWithPrivy(signer, amount).finally(privy.refreshBalance)}
        />
      )}
      <p className={styles.sub} role={error ? "alert" : undefined}>
        {error
          ? error
          : figures === null
            ? `Your wallet ${shortKey(state.address)} has no Testnet XLM yet. Fund it from Friendbot, then pay.`
            : figures
              ? `Your wallet ${shortKey(state.address)} can send ${formatXlm(figures.spendable)} XLM.${short ? " That is less than this amount." : ""}`
              : balance.status === "error"
                ? balance.error
                : "Reading your wallet's Testnet balance…"}
      </p>
      {error ? (
        <button type="button" className={buttonClass("line", "small")} onClick={privy.retry} style={{ justifySelf: "start", marginTop: 8 }}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

function PayButton({ label, variant, disabled, onClick }: { label: string; variant: "ink" | "teal" | "line"; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className={buttonClass(variant, "wide")} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
}

const NO_FREIGHTER = "No Freighter (now Varial) browser extension found. It works in desktop Chrome, Brave, Edge and Firefox. On a phone, use Judge Mode or the email wallet.";

function walletLabel(status: Payer["wallet"]["status"]): string {
  if (status === "Detecting") return "Looking for Freighter…";
  if (status === "WrongNetwork") return "Switch Freighter to Testnet";
  return "Connect Freighter";
}

function walletHint(status: Payer["wallet"]["status"], error: string | null, testnetPayer: string | null): string {
  if (status === "WrongNetwork") return "Freighter is on another network. Switch it to Testnet, then reload.";
  if (status === "Error" && error) return error;
  if (testnetPayer) return `The Testnet payer for this tab is ${shortKey(testnetPayer)}. It disappears when you close this tab.`;
  return "Testnet 1-Click Pay makes a temporary Testnet wallet for this tab. It disappears when you close this tab.";
}

const FLOW_TEXT: Record<string, string> = {
  Funding: "Getting free Testnet XLM from Friendbot…",
  Signing: "Waiting for the signature…",
  Submitting: "Sending the payment to Stellar Testnet…",
};

function FlowStatus({ payer }: { payer: Payer }) {
  const { flow } = payer;
  if (flow.status === "Idle") return null;
  if (flow.status === "Confirmed")
    return (
      <div className={`${styles.status} ${styles.statusOk}`} role="status" style={{ marginTop: 0, marginBottom: 16 }}>
        <span style={{ flex: 1 }}>
          Recorded by contract: {formatXlm(flow.amount ?? 0n)} XLM in ledger {flow.ledger}.{" "}
          <a href={`${TESTNET.explorerUrl}/tx/${flow.hash}`} target="_blank" rel="noreferrer">
            View transaction ↗
          </a>
        </span>
        <button type="button" className={buttonClass("line", "small")} onClick={payer.reset}>
          Done
        </button>
      </div>
    );
  if (flow.status === "Failed") {
    const canFund = flow.error === NO_TESTNET_XLM && payer.wallet.address !== null;
    const { funding } = payer;
    return (
      <div className={`${styles.status} ${styles.statusBad}`} role="alert">
        <span style={{ flex: 1 }}>
          {canFund && funding?.status === "pending" ? "Getting free Testnet XLM from Friendbot…" : canFund && funding?.status === "error" ? funding.error : flow.error}
        </span>
        {canFund ? (
          <button type="button" className={buttonClass("line", "small")} disabled={funding?.status === "pending"} onClick={() => void payer.fundFreighter()}>
            Fund on Testnet
          </button>
        ) : null}
        <button type="button" className={buttonClass("line", "small")} onClick={payer.retry}>
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className={styles.status} role="status">
      <span className={styles.spin} aria-hidden="true" />
      {FLOW_TEXT[flow.status]}
    </div>
  );
}

const CLOSED: Record<string, { title: string; text: string }> = {
  Paid: { title: "Paid", text: "This invoice is paid in full. The merchant can now withdraw it." },
  Overpaid: { title: "Paid, with extra", text: "More than the amount due was paid. The extra waits in the contract and can be refunded to the payer." },
  Settled: { title: "Paid and settled", text: "This invoice is paid and the merchant has withdrawn it." },
  Voided: { title: "Cancelled by the merchant", text: "This invoice cannot be paid. Anything recorded for it goes back to the payer." },
  Expired: {
    title: "Expired",
    text: "This invoice expired 72 hours after its due date and cannot be paid. A payment sent to its address now is not booked into it. It shows under the merchant's unmatched deposits, and only the merchant can return it.",
  },
};

function Closed({ invoice, bookings, contractId, late }: { invoice: Invoice; bookings: Booking[]; contractId: string; late: boolean }) {
  const info = late
    ? {
        title: "Payment is closed",
        text: "The due date has passed, so the contract no longer accepts payments for this invoice. Money sent to its address now would not be booked into it. Ask the merchant for a new invoice.",
      }
    : CLOSED[invoice.state]!;
  return (
    <>
      <div className={styles.top}>
        <span className="label">{bookings.length ? "Receipt" : "Invoice closed"}</span>
        <StatusPill state={invoice.state} />
      </div>
      <h2 className={styles.big} style={{ marginTop: 16 }}>
        {info.title}
      </h2>
      <p className="muted" style={{ fontSize: 14, marginTop: 8 }}>
        {info.text}
      </p>
      {invoice.state === "Overpaid" ? (
        <p className={styles.sub} style={{ textAlign: "left" }}>
          Extra paid: {formatXlm(invoice.paid - invoice.due)} XLM.
        </p>
      ) : null}
      {bookings.length ? <Receipt invoice={invoice} bookings={bookings} contractId={contractId} /> : null}
    </>
  );
}

function Receipt({ invoice, bookings, contractId }: { invoice: Invoice; bookings: Booking[]; contractId: string }) {
  const [payHashes, setPayHashes] = useState<string[] | null>(null);
  const load = useCallback(async () => {
    try {
      const health = await rpcServer(TESTNET).getHealth();
      const found = await recordedPayments(TESTNET, contractId, invoice.id, health.oldestLedger);
      setPayHashes(found.map((p) => p.txHash));
    } catch {
      setPayHashes([]);
    }
  }, [contractId, invoice.id]);
  useEffect(() => {
    if (bookings.some((b) => b.source === "Pay")) void load();
  }, [bookings, load]);

  let payIndex = 0;
  return (
    <div className={styles.receipt}>
      {bookings.map((b, i) => {
        const hash = b.source === "Book" ? b.txHash : (payHashes?.[payIndex++] ?? null);
        return (
          <div key={i} className={styles.rrow}>
            <span>
              <b>{formatXlm(b.amount)} XLM</b>
              <span className="faint" style={{ display: "block", fontSize: 12.5 }}>
                {formatDateTime(b.paidAt)} · ledger {b.ledger}
              </span>
            </span>
            <span className="label" style={{ color: b.source === "Pay" ? "var(--teal)" : "var(--muted)", alignSelf: "center" }}>
              {b.source === "Pay" ? "Recorded by contract" : "Booked by merchant"}
            </span>
            {hash ? (
              <span className="mono faint" style={{ fontSize: 12, display: "flex", gap: 8, alignItems: "center", gridColumn: "1 / -1" }}>
                <a href={`${TESTNET.explorerUrl}/tx/${hash}`} target="_blank" rel="noreferrer">
                  {shortKey(hash, 8, 8)} ↗
                </a>
                <CopyButton text={hash} label="Copy transaction hash" />
              </span>
            ) : null}
          </div>
        );
      })}
      {invoice.payer ? (
        <p className="faint" style={{ fontSize: 12.5, marginTop: 12 }}>
          Payer: <span className="mono">{shortKey(invoice.payer, 6, 6)}</span>
        </p>
      ) : null}
    </div>
  );
}
