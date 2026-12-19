import { toDocketError } from "@docket/client/errors";
import { UserDeclined } from "@docket/client/keeper/runner";

/** A Testnet account that does not exist yet: Friendbot creates and funds it. */
export const NO_TESTNET_XLM = "This account has no Testnet XLM yet. Fund it with Friendbot.";

/** Says what failed in plain words. Contract errors use the contract's own message. */
export function plainError(failure: unknown): string {
  if (failure instanceof UserDeclined) return failure.message;
  const text =
    failure instanceof Error
      ? failure.message
      : typeof failure === "object" && failure !== null && "message" in failure
        ? String(failure.message)
        : String(failure);
  if (/429|rate.?limit|too many requests/i.test(text)) return "Stellar Testnet is rate-limiting requests right now. Wait a few seconds and try again.";
  if (/account not found/i.test(text)) return NO_TESTNET_XLM;
  if (/friendbot/i.test(text)) return "Friendbot could not fund the test account right now. Try again in a moment.";
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(text)) return "Could not reach Stellar Testnet. Check your connection and try again.";
  return toDocketError(failure).message;
}
