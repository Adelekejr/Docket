import type { PrivyStatus } from "@docket/client/flows/privy";

/** What the email or passkey wallet is doing, in the words docs/APP-STATES.md gives each state. */
export const PRIVY_TEXT: Record<PrivyStatus, string> = {
  SignedOut: "Sign in with email or passkey.",
  SigningIn: "Finish signing in in the Privy window.",
  CreatingWallet: "Creating your Stellar wallet.",
  Ready: "Signed in.",
  Funding: "Getting free Testnet XLM from Friendbot.",
  Signing: "Signing with your email or passkey wallet.",
  Declined: "The signature was declined. Nothing was sent.",
  Error: "Something went wrong.",
};
