use soroban_sdk::{contracttype, Address, BytesN, String};

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum State {
    Open = 0,
    PartiallyPaid = 1,
    Paid = 2,
    Overpaid = 3,
    Settled = 4,
    Voided = 5,
    Expired = 6,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub id: u64,
    pub client: String,
    pub note: String,
    pub due: i128,
    pub due_date: u64,
    pub created_at: u64,
    pub state: State,
    pub payer: Option<Address>,
    pub paid: i128,
    pub held: i128,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Source {
    Pay = 0,
    Book = 1,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Booking {
    pub source: Source,
    pub amount: i128,
    pub from: Address,
    pub paid_at: u64,
    pub ledger: u32,
    pub tx_hash: Option<BytesN<32>>,
    pub event_index: Option<u32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BookEntry {
    pub id: u64,
    pub amount: i128,
    pub from: Address,
    pub paid_at: u64,
    pub tx_hash: BytesN<32>,
    pub ledger: u32,
    pub event_index: u32,
}
