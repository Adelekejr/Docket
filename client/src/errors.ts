/** Contract error codes (contract/src/error.rs) and what to tell a person about each. */
export const CONTRACT_ERRORS = {
  101: ["NotInitialized", "This contract was never set up."],
  102: ["UnknownInvoice", "There is no invoice with this number."],
  103: ["InvalidAmount", "The amount must be greater than zero."],
  104: ["InvalidDueDate", "The due date must be in the future."],
  105: ["TextTooLong", "The client name or note is too long."],
  106: ["WrongState", "The invoice is not in a state that allows this."],
  107: ["WrongPayer", "This invoice is tied to a different payer wallet."],
  108: ["PastDueDate", "The due date has passed, so this invoice no longer takes payments."],
  109: ["LatePayment", "The payment arrived after the due date."],
  110: ["DuplicateEvent", "This payment was already booked."],
  111: ["ExceedsUnaccounted", "The contract does not hold enough unallocated funds for this."],
  112: ["BatchTooLarge", "Too many payments in one booking."],
  113: ["NotYetExpired", "The 72-hour grace period after the due date has not passed yet."],
  114: ["NothingHeld", "There is nothing held for this invoice to refund."],
  115: ["Overflow", "The amount is too large."],
} as const satisfies Record<number, readonly [string, string]>;

type ContractErrorCode = keyof typeof CONTRACT_ERRORS;

export class DocketError extends Error {
  readonly code: number | undefined;
  readonly name: string;

  constructor(code: number | undefined, detail: string) {
    const known = code !== undefined && code in CONTRACT_ERRORS;
    const entry = known ? CONTRACT_ERRORS[code as ContractErrorCode] : undefined;
    super(entry ? entry[1] : detail);
    this.code = code;
    this.name = entry ? entry[0] : code === undefined ? "TransactionFailed" : `ContractError${code}`;
  }
}

/** Finds the contract error code in a simulation or transaction failure message. */
export function toDocketError(failure: unknown): DocketError {
  const text = failure instanceof Error ? failure.message : String(failure);
  const match = /Error\(Contract, #(\d+)\)/.exec(text);
  return new DocketError(match ? Number(match[1]) : undefined, text);
}
