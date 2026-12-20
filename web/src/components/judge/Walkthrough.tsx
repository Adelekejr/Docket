"use client";

import Link from "next/link";
import { useCallback, useReducer, useRef, useState } from "react";
import { invoiceLabel } from "@docket/client/address";
import { TESTNET } from "@docket/client/config";
import { WALK_INITIAL, walkReducer, type WalkState } from "@docket/client/flows/walkthrough";
import { SCENARIOS, type Scenario, type ScenarioContext } from "@docket/client/scenarios";
import { buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/States";
import { plainError } from "@/lib/errors";
import { plural } from "@/lib/format";
import { tabPayer } from "@/lib/payer";
import { useSession } from "@/lib/session";
import { ExpiredPath } from "./ExpiredPath";
import { JudgeStart } from "./JudgeStart";
import styles from "./judge.module.css";

const EXPIRED = "expired";

export function Walkthrough() {
  const { merchant, contract, keeper } = useSession();
  const [selected, setSelected] = useState<string>(SCENARIOS[0]!.id);
  const [walk, dispatch] = useReducer(walkReducer, WALK_INITIAL);
  const ctx = useRef<ScenarioContext | null>(null);
  const ready = merchant?.kind === "judge" && contract;

  const runFrom = useCallback(
    async (scenario: Scenario, from: number) => {
      const context = ctx.current;
      if (!context) return;
      for (let i = from; i < scenario.steps.length; i += 1) {
        try {
          dispatch({ type: "STEP_OK", result: await scenario.steps[i]!.run(context) });
        } catch (failure) {
          dispatch({ type: "STEP_FAILED", error: plainError(failure) });
          return;
        }
      }
    },
    [],
  );

  const run = (scenario: Scenario) => {
    if (!merchant || !contract) return;
    ctx.current = { contract, merchant: merchant.signer, payer: tabPayer, invoiceId: null };
    dispatch({ type: "RUN", scenario: scenario.id, steps: scenario.steps.length });
    void runFrom(scenario, 0);
  };

  const retry = (scenario: Scenario) => {
    dispatch({ type: "RETRY" });
    void runFrom(scenario, walk.step);
  };

  const scenario = SCENARIOS.find((s) => s.id === selected) ?? null;
  const busy = walk.status === "Running";

  return (
    <div className={styles.layout}>
      <nav className={styles.list} aria-label="Scenarios">
        {SCENARIOS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`${styles.item} ${selected === s.id ? styles.itemOn : ""}`}
            aria-current={selected === s.id}
            onClick={() => setSelected(s.id)}
          >
            <span className="label">{String(i + 1).padStart(2, "0")} · {s.path}</span>
            <b>{s.title}</b>
            <span className={styles.itemMeta}>
              {statusWord(walk, s.id) || `${plural(s.steps.length, "step")}, live`}
            </span>
          </button>
        ))}
        <button
          type="button"
          className={`${styles.item} ${selected === EXPIRED ? styles.itemOn : ""}`}
          aria-current={selected === EXPIRED}
          onClick={() => setSelected(EXPIRED)}
        >
          <span className="label">{String(SCENARIOS.length + 1).padStart(2, "0")} · recorded</span>
          <b>Expired path</b>
          <span className={styles.itemMeta}>Real transactions, recorded</span>
        </button>
      </nav>

      <section className={styles.panel} aria-live="polite">
        {selected === EXPIRED ? (
          <ExpiredPath />
        ) : !ready ? (
          <JudgeStart />
        ) : scenario ? (
          <ScenarioPanel
            scenario={scenario}
            walk={walk}
            busy={busy}
            invoiceId={walk.scenario === scenario.id ? (ctx.current?.invoiceId ?? null) : null}
            contractId={contract.contractId}
            keeperStopped={keeper.status === "Failed"}
            onRun={() => run(scenario)}
            onRetry={() => retry(scenario)}
          />
        ) : null}
      </section>
    </div>
  );
}

/** The scenario's line in the list. A scenario finished earlier in this tab keeps "Done" while another one runs. */
function statusWord(walk: WalkState, id: string): string {
  const finished = walk.finished[id] ? "✓ Done" : "";
  if (walk.scenario !== id) return finished;
  if (walk.status === "Running") return `Running step ${walk.step + 1} of ${walk.steps}${finished ? " (done before)" : ""}`;
  if (walk.status === "Done") return "✓ Done";
  if (walk.status === "Failed") return `Stopped at step ${walk.step + 1}${finished ? " (done before)" : ""}`;
  return finished;
}

function ScenarioPanel(props: {
  scenario: Scenario;
  walk: WalkState;
  busy: boolean;
  invoiceId: bigint | null;
  contractId: string;
  keeperStopped: boolean;
  onRun: () => void;
  onRetry: () => void;
}) {
  const { scenario, walk, busy, invoiceId, contractId } = props;
  const mine = walk.scenario === scenario.id;
  // A scenario finished earlier in this tab, while another one is current, shows its earlier results.
  const earlier = !mine ? walk.finished[scenario.id] : undefined;
  const results = mine ? walk.results : (earlier ?? []);
  return (
    <>
      <div className={styles.head}>
        <span className="label">Live on Testnet · {scenario.path}</span>
        <h2>{scenario.title}</h2>
        <p className="muted">{scenario.summary}</p>
      </div>
      <ol className={styles.steps}>
        {scenario.steps.map((step, i) => {
          const result = results[i];
          const state = result ? "done" : mine && walk.step === i ? (walk.status === "Failed" ? "failed" : walk.status === "Running" ? "running" : "idle") : "idle";
          return (
            <li key={step.title} className={styles.step} data-state={state}>
              <span className={styles.dot} aria-hidden="true">
                {state === "done" ? "✓" : state === "failed" ? "!" : i + 1}
              </span>
              <div>
                <b>{step.title}</b>
                {result ? <p className="muted">{result.note}</p> : null}
                {state === "failed" ? (
                  <p className={styles.bad} role="alert">
                    {walk.error}
                  </p>
                ) : null}
                {state === "running" ? <p className="faint">Working on Testnet…</p> : null}
                {result?.txs.map((t) => (
                  <a key={t.hash} className={styles.tx} href={`${TESTNET.explorerUrl}/tx/${t.hash}`} target="_blank" rel="noreferrer">
                    <span className="label">{t.label}</span>
                    <span className="mono">
                      {t.hash.slice(0, 10)}…{t.hash.slice(-6)} ↗
                    </span>
                  </a>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {scenario.path === "W address" && props.keeperStopped ? (
        <Notice title="The keeper stopped" tone="error">
          The keeper books W-address payments. Open the dashboard and retry it, then retry this step.
        </Notice>
      ) : null}
      <div className={styles.actions}>
        {mine && walk.status === "Failed" ? (
          <button type="button" className={buttonClass("teal")} onClick={props.onRetry}>
            Retry step {walk.step + 1}
          </button>
        ) : (
          <button type="button" className={buttonClass("teal")} onClick={props.onRun} disabled={busy}>
            {busy && mine ? "Running…" : (mine && walk.status === "Done") || earlier ? "Run again" : "Run this scenario"}
          </button>
        )}
        {invoiceId !== null ? (
          <>
            <Link className={buttonClass("line")} href="/app">
              {invoiceLabel(invoiceId)} in the dashboard
            </Link>
            <Link className={buttonClass("line")} href={`/pay/${contractId}/${invoiceId}`} target="_blank" rel="noopener">
              Its pay page ↗
            </Link>
          </>
        ) : null}
      </div>
    </>
  );
}
