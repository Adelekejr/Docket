"use client";

import { usePrivyWallet } from "@/lib/privyContext";
import { buttonClass, type ButtonVariant } from "../ui/button";
import { PRIVY_TEXT } from "./text";
import w from "./wallet.module.css";

/** "Sign in with email or passkey", with what the sign-in is doing. Hidden without Privy or once signed in. */
export function PrivySignIn({ variant, wide }: { variant: ButtonVariant; wide?: boolean }) {
  const privy = usePrivyWallet();
  if (!privy || privy.state.address) return null;
  const { status, error } = privy.state;
  const busy = status === "SigningIn" || status === "CreatingWallet";
  return (
    <div className={w.signin}>
      <button
        type="button"
        className={buttonClass(variant, wide ? "wide" : undefined)}
        disabled={!privy.ready || busy}
        onClick={() => {
          privy.retry();
          privy.signIn();
        }}
      >
        {busy ? PRIVY_TEXT[status] : "Sign in with email or passkey"}
      </button>
      {status === "Error" && error ? (
        <p className={w.error} role="alert">
          {error}
        </p>
      ) : (
        <span className="sr-only" role="status">
          {busy ? PRIVY_TEXT[status] : ""}
        </span>
      )}
    </div>
  );
}
