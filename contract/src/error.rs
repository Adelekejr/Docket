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
    Overflow = 9,
}
