"use client";

import { useState } from "react";
import { shortKey } from "@/lib/format";
import { usePrivyWallet } from "@/lib/privyContext";
import { WalletPanel } from "./WalletPanel";
import w from "./wallet.module.css";

/** The signed-in email or passkey wallet's G address. Opens the wallet panel. Hidden when not signed in. */
export function WalletButton({ look }: { look: "pill" | "inline" }) {
  const privy = usePrivyWallet();
  const [open, setOpen] = useState(false);
  const address = privy?.state.address;
  if (!privy || !address) return null;
  return (
    <>
      <button type="button" className={look === "pill" ? w.pill : w.trigger} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`Open your wallet ${address}`}>
        <i aria-hidden="true" />
        {shortKey(address)}
      </button>
      {open ? <WalletPanel privy={privy} address={address} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
