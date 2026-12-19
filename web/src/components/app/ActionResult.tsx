"use client";

import { TESTNET } from "@docket/client/config";
import { NO_TESTNET_XLM } from "@/lib/errors";
import { useSession } from "@/lib/session";
import { buttonClass } from "../ui/button";
import d from "./dash.module.css";

/** The outcome of the last signed action, with its transaction hash. */
export function ActionResult({ only }: { only: string[] }) {
  const { action, fundFreighter } = useSession();
  if (!action || !only.includes(action.key)) return null;
  if (action.status === "pending") return <p className={d.result} role="status">Waiting for Stellar Testnet…</p>;
  if (action.status === "error")
    return (
      <>
        <p className={`${d.result} ${d.resultBad}`} role="alert">{action.error}</p>
        {action.error === NO_TESTNET_XLM && fundFreighter ? (
          <button type="button" className={buttonClass("line")} onClick={fundFreighter}>
            Fund on Testnet
          </button>
        ) : null}
      </>
    );
  return (
    <p className={d.result} role="status">
      Done.{" "}
      {action.hash ? (
        <a className="mono" href={`${TESTNET.explorerUrl}/tx/${action.hash}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
          {action.hash.slice(0, 10)}…{action.hash.slice(-6)}
        </a>
      ) : null}
    </p>
  );
}
