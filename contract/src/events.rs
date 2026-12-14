use soroban_sdk::{contractevent, Address, String};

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
