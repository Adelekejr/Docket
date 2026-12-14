use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    UnknownInvoice = 2,
    InvalidAmount = 3,
    InvalidDueDate = 4,
    TextTooLong = 5,
    WrongState = 6,
    WrongPayer = 7,
    PastDueDate = 8,
    LatePayment = 9,
    DuplicateEvent = 10,
    ExceedsUnaccounted = 11,
    BatchTooLarge = 12,
    NotYetExpired = 13,
    NothingHeld = 14,
    Overflow = 15,
}
