use soroban_sdk::contracterror;

/// Codes start at 101 so they never collide with the token contract's own
/// error codes (1 to 13), which surface unchanged when a transfer fails.
#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 101,
    UnknownInvoice = 102,
    InvalidAmount = 103,
    InvalidDueDate = 104,
    TextTooLong = 105,
    WrongState = 106,
    WrongPayer = 107,
    PastDueDate = 108,
    LatePayment = 109,
    DuplicateEvent = 110,
    ExceedsUnaccounted = 111,
    BatchTooLarge = 112,
    NotYetExpired = 113,
    NothingHeld = 114,
    Overflow = 115,
}
