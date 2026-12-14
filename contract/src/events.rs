use soroban_sdk::{contractevent, Address, BytesN, String};

use crate::types::State;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCreated {
    #[topic]
    pub id: u64,
    pub client: String,
    pub due: i128,
    pub due_date: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentRecorded {
    #[topic]
    pub id: u64,
    pub payer: Address,
    pub amount: i128,
    pub paid: i128,
    pub state: State,
    pub ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Booked {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub paid: i128,
    pub state: State,
    pub tx_hash: BytesN<32>,
    pub ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SurplusRefunded {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub to: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdrawn {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub to: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Voided {
    #[topic]
    pub id: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Expired {
    #[topic]
    pub id: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaidRefunded {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub to: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct StrayReturned {
    #[topic]
    pub token: Address,
    pub amount: i128,
    pub to: Address,
}
