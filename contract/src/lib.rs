#![no_std]

mod error;
mod events;
mod machine;
mod storage;
mod types;

#[cfg(test)]
extern crate std;
#[cfg(test)]
mod tests;

use soroban_sdk::{contract, contractimpl, token, Address, Env, String, Vec};

pub use error::Error;
pub use machine::GRACE_PERIOD_SECS;
pub use types::{BookEntry, Booking, Invoice, Source, State};

pub const MAX_BOOK_BATCH: u32 = 20;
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

fn moved_total(total: i128, inv: &Invoice, next: &machine::Position) -> Result<i128, Error> {
    let delta = next.held.checked_sub(inv.held).ok_or(Error::Overflow)?;
    total.checked_add(delta).ok_or(Error::Overflow)
}

fn adopt(inv: &mut Invoice, next: machine::Position) {
    inv.state = next.state;
    inv.paid = next.paid;
    inv.held = next.held;
}

fn check_payer(inv: &Invoice, from: &Address) -> Result<(), Error> {
    match &inv.payer {
        Some(recorded) if recorded != from => Err(Error::WrongPayer),
        _ => Ok(()),
    }
}

fn balance(env: &Env, token: &Address) -> i128 {
    token::TokenClient::new(env, token).balance(&env.current_contract_address())
}

fn send(env: &Env, token: &Address, to: &Address, amount: i128) {
    token::TokenClient::new(env, token).transfer(&env.current_contract_address(), to, &amount);
}

/// Runs one anyone-may-call transition and pays out to the stored address it names.
fn settle(env: &Env, id: u64, event: machine::Event) -> Result<(Invoice, i128, Address), Error> {
    let merchant = storage::merchant(env)?;
    let token = storage::token(env)?;
    let mut inv = storage::invoice(env, id)?;
    let step = machine::apply(position(&inv), event)?;
    let total = moved_total(storage::total_held(env)?, &inv, &step.next)?;
    let (amount, to) = match step.payout {
        machine::Payout::ToMerchant(amount) => (amount, merchant),
        machine::Payout::ToPayer(amount) => (amount, inv.payer.clone().ok_or(Error::WrongPayer)?),
        machine::Payout::None => return Err(Error::NothingHeld),
    };
    adopt(&mut inv, step.next);
    storage::set_invoice(env, &inv);
    storage::set_total_held(env, total);
    send(env, &token, &to, amount);
    Ok((inv, amount, to))
}

/// Runs void or expire, which only change the state.
fn mark(env: &Env, id: u64, event: machine::Event) -> Result<(), Error> {
    let mut inv = storage::invoice(env, id)?;
    let step = machine::apply(position(&inv), event)?;
    adopt(&mut inv, step.next);
    storage::set_invoice(env, &inv);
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
        let token = storage::token(&env)?;
        payer.require_auth();
        let mut inv = storage::invoice(&env, invoice_id)?;
        let now = env.ledger().timestamp();
        let step = machine::apply(position(&inv), machine::Event::Pay { amount, now })?;
        check_payer(&inv, &payer)?;
        let total = moved_total(storage::total_held(&env)?, &inv, &step.next)?;
        token::TokenClient::new(&env, &token).transfer(
            &payer,
            &env.current_contract_address(),
            &amount,
        );
        inv.payer = Some(payer.clone());
        adopt(&mut inv, step.next);
        storage::set_invoice(&env, &inv);
        storage::set_total_held(&env, total);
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

    pub fn book(env: Env, entries: Vec<BookEntry>) -> Result<(), Error> {
        storage::merchant(&env)?.require_auth();
        if entries.len() > MAX_BOOK_BATCH {
            return Err(Error::BatchTooLarge);
        }
        let token = storage::token(&env)?;
        let held_limit = balance(&env, &token);
        let mut total = storage::total_held(&env)?;
        let mut cursor = storage::last_booking(&env);
        for entry in entries.iter() {
            let mut inv = storage::invoice(&env, entry.id)?;
            let step = machine::apply(
                position(&inv),
                machine::Event::Book {
                    amount: entry.amount,
                    paid_at: entry.paid_at,
                },
            )?;
            check_payer(&inv, &entry.from)?;
            if storage::is_seen(&env, &entry.tx_hash, entry.event_index) {
                return Err(Error::DuplicateEvent);
            }
            total = moved_total(total, &inv, &step.next)?;
            if total > held_limit {
                return Err(Error::ExceedsUnaccounted);
            }
            inv.payer = Some(entry.from.clone());
            adopt(&mut inv, step.next);
            storage::set_invoice(&env, &inv);
            storage::mark_seen(&env, &entry.tx_hash, entry.event_index);
            storage::push_booking(
                &env,
                entry.id,
                Booking {
                    source: Source::Book,
                    amount: entry.amount,
                    from: entry.from.clone(),
                    paid_at: entry.paid_at,
                    ledger: entry.ledger,
                    tx_hash: Some(entry.tx_hash.clone()),
                    event_index: Some(entry.event_index),
                },
            );
            let here = (entry.ledger, entry.event_index);
            if cursor.is_none_or(|last| here > last) {
                cursor = Some(here);
            }
            events::Booked {
                id: entry.id,
                amount: entry.amount,
                paid: inv.paid,
                state: inv.state,
                tx_hash: entry.tx_hash,
                ledger: entry.ledger,
            }
            .publish(&env);
        }
        storage::set_total_held(&env, total);
        if let Some(last) = cursor {
            storage::set_last_booking(&env, last);
        }
        Ok(())
    }

    pub fn refund_surplus(env: Env, id: u64) -> Result<(), Error> {
        let (_, amount, to) = settle(&env, id, machine::Event::RefundSurplus)?;
        events::SurplusRefunded { id, amount, to }.publish(&env);
        Ok(())
    }

    pub fn withdraw(env: Env, id: u64) -> Result<(), Error> {
        let (_, amount, to) = settle(&env, id, machine::Event::Withdraw)?;
        events::Withdrawn { id, amount, to }.publish(&env);
        Ok(())
    }

    pub fn refund_paid(env: Env, id: u64) -> Result<(), Error> {
        let (_, amount, to) = settle(&env, id, machine::Event::RefundPaid)?;
        events::PaidRefunded { id, amount, to }.publish(&env);
        Ok(())
    }

    pub fn void(env: Env, id: u64) -> Result<(), Error> {
        storage::merchant(&env)?.require_auth();
        mark(&env, id, machine::Event::Void)?;
        events::Voided { id }.publish(&env);
        Ok(())
    }

    pub fn expire(env: Env, id: u64) -> Result<(), Error> {
        storage::merchant(&env)?;
        let now = env.ledger().timestamp();
        mark(&env, id, machine::Event::Expire { now })?;
        events::Expired { id }.publish(&env);
        Ok(())
    }

    pub fn return_stray(env: Env, token: Address, amount: i128, to: Address) -> Result<(), Error> {
        storage::merchant(&env)?.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if token == storage::token(&env)? && amount > Self::unaccounted(env.clone())? {
            return Err(Error::ExceedsUnaccounted);
        }
        send(&env, &token, &to, amount);
        events::StrayReturned { token, amount, to }.publish(&env);
        Ok(())
    }

    pub fn extend_ttl(env: Env, id: u64) -> Result<(), Error> {
        storage::merchant(&env)?;
        storage::extend_invoice(&env, id)
    }

    pub fn invoice(env: Env, id: u64) -> Result<Invoice, Error> {
        storage::merchant(&env)?;
        storage::invoice(&env, id)
    }

    pub fn bookings(env: Env, id: u64) -> Result<Vec<Booking>, Error> {
        storage::merchant(&env)?;
        storage::invoice(&env, id)?;
        Ok(storage::bookings(&env, id))
    }

    pub fn invoice_count(env: Env) -> Result<u64, Error> {
        storage::merchant(&env)?;
        storage::invoice_count(&env)
    }

    pub fn last_booking(env: Env) -> Result<Option<(u32, u32)>, Error> {
        storage::merchant(&env)?;
        Ok(storage::last_booking(&env))
    }

    pub fn unaccounted(env: Env) -> Result<i128, Error> {
        storage::merchant(&env)?;
        let token = storage::token(&env)?;
        balance(&env, &token)
            .checked_sub(storage::total_held(&env)?)
            .ok_or(Error::Overflow)
    }
}
