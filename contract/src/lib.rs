#![no_std]

mod error;
mod events;
mod machine;
mod storage;
mod types;

use soroban_sdk::{contract, contractimpl, token, Address, Env, String, Vec};

pub use error::Error;
pub use types::{Booking, Invoice, Source, State};

pub const MAX_CLIENT_BYTES: u32 = 48;
pub const MAX_NOTE_BYTES: u32 = 96;

#[contract]
pub struct Docket;

fn position(inv: &Invoice) -> machine::Position {
    machine::Position {
        state: inv.state,
        due: inv.due,
        due_date: inv.due_date,
        paid: inv.paid,
        held: inv.held,
    }
}

fn store_position(env: &Env, inv: &mut Invoice, next: machine::Position) -> Result<(), Error> {
    let delta = next.held.checked_sub(inv.held).ok_or(Error::Overflow)?;
    let total = storage::total_held(env)?
        .checked_add(delta)
        .ok_or(Error::Overflow)?;
    inv.state = next.state;
    inv.paid = next.paid;
    inv.held = next.held;
    storage::set_invoice(env, inv);
    storage::set_total_held(env, total);
    Ok(())
}

#[contractimpl]
impl Docket {
    pub fn __constructor(env: Env, merchant: Address, token: Address) {
        storage::init(&env, &merchant, &token);
    }

    pub fn create_invoice(
        env: Env,
        client: String,
        note: String,
        due: i128,
        due_date: u64,
    ) -> Result<u64, Error> {
        storage::merchant(&env)?.require_auth();
        if due <= 0 {
            return Err(Error::InvalidAmount);
        }
        let now = env.ledger().timestamp();
        if due_date <= now {
            return Err(Error::InvalidDueDate);
        }
        if client.len() > MAX_CLIENT_BYTES || note.len() > MAX_NOTE_BYTES {
            return Err(Error::TextTooLong);
        }
        let id = storage::invoice_count(&env)?
            .checked_add(1)
            .ok_or(Error::Overflow)?;
        let invoice = Invoice {
            id,
            client: client.clone(),
            note,
            due,
            due_date,
            created_at: now,
            state: State::Open,
            payer: None,
            paid: 0,
            held: 0,
        };
        storage::set_invoice(&env, &invoice);
        storage::set_invoice_count(&env, id);
        events::InvoiceCreated {
            id,
            client,
            due,
            due_date,
        }
        .publish(&env);
        Ok(id)
    }

    pub fn pay(env: Env, invoice_id: u64, payer: Address, amount: i128) -> Result<(), Error> {
        payer.require_auth();
        let token = storage::token(&env)?;
        let mut inv = storage::invoice(&env, invoice_id)?;
        let now = env.ledger().timestamp();
        let next = machine::apply(position(&inv), machine::Event::Pay { amount, now })?;
        if let Some(recorded) = &inv.payer {
            if *recorded != payer {
                return Err(Error::WrongPayer);
            }
        }
        token::TokenClient::new(&env, &token).transfer(
            &payer,
            &env.current_contract_address(),
            &amount,
        );
        inv.payer = Some(payer.clone());
        store_position(&env, &mut inv, next)?;
        let ledger = env.ledger().sequence();
        storage::push_booking(
            &env,
            invoice_id,
            Booking {
                source: Source::Pay,
                amount,
                from: payer.clone(),
                paid_at: now,
                ledger,
                tx_hash: None,
                event_index: None,
            },
        );
        events::PaymentRecorded {
            id: invoice_id,
            payer,
            amount,
            paid: inv.paid,
            state: inv.state,
            ledger,
        }
        .publish(&env);
        Ok(())
    }

    pub fn invoice(env: Env, id: u64) -> Result<Invoice, Error> {
        storage::merchant(&env)?;
        storage::invoice(&env, id)
    }

    pub fn bookings(env: Env, id: u64) -> Result<Vec<Booking>, Error> {
        storage::invoice(&env, id)?;
        Ok(storage::bookings(&env, id))
    }
}
