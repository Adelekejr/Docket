use soroban_sdk::{contracttype, Address, BytesN, Env, Vec};

use crate::error::Error;
use crate::types::{Booking, Invoice};

pub const TTL_THRESHOLD: u32 = 432_000;
pub const TTL_EXTEND_TO: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
enum Key {
    Merchant,
    Token,
    InvoiceCount,
    TotalHeld,
    LastBooking,
    Invoice(u64),
    Bookings(u64),
    Seen(BytesN<32>, u32),
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn bump_persistent(env: &Env, key: &Key) {
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn init(env: &Env, merchant: &Address, token: &Address) {
    let s = env.storage().instance();
    s.set(&Key::Merchant, merchant);
    s.set(&Key::Token, token);
    s.set(&Key::InvoiceCount, &0u64);
    s.set(&Key::TotalHeld, &0i128);
    bump_instance(env);
}

pub fn merchant(env: &Env) -> Result<Address, Error> {
    bump_instance(env);
    env.storage()
        .instance()
        .get(&Key::Merchant)
        .ok_or(Error::NotInitialized)
}

pub fn token(env: &Env) -> Result<Address, Error> {
    env.storage()
        .instance()
        .get(&Key::Token)
        .ok_or(Error::NotInitialized)
}

pub fn invoice_count(env: &Env) -> Result<u64, Error> {
    env.storage()
        .instance()
        .get(&Key::InvoiceCount)
        .ok_or(Error::NotInitialized)
}

pub fn set_invoice_count(env: &Env, count: u64) {
    env.storage().instance().set(&Key::InvoiceCount, &count);
}

pub fn total_held(env: &Env) -> Result<i128, Error> {
    env.storage()
        .instance()
        .get(&Key::TotalHeld)
        .ok_or(Error::NotInitialized)
}

pub fn set_total_held(env: &Env, total: i128) {
    env.storage().instance().set(&Key::TotalHeld, &total);
}

pub fn invoice(env: &Env, id: u64) -> Result<Invoice, Error> {
    let key = Key::Invoice(id);
    let invoice = env
        .storage()
        .persistent()
        .get(&key)
        .ok_or(Error::UnknownInvoice)?;
    bump_persistent(env, &key);
    Ok(invoice)
}

pub fn set_invoice(env: &Env, invoice: &Invoice) {
    let key = Key::Invoice(invoice.id);
    env.storage().persistent().set(&key, invoice);
    bump_persistent(env, &key);
}

pub fn bookings(env: &Env, id: u64) -> Vec<Booking> {
    let key = Key::Bookings(id);
    match env.storage().persistent().get(&key) {
        Some(list) => {
            bump_persistent(env, &key);
            list
        }
        None => Vec::new(env),
    }
}

pub fn extend_invoice(env: &Env, id: u64) -> Result<(), Error> {
    invoice(env, id)?;
    let key = Key::Bookings(id);
    if env.storage().persistent().has(&key) {
        bump_persistent(env, &key);
    }
    bump_instance(env);
    Ok(())
}

pub fn is_seen(env: &Env, tx_hash: &BytesN<32>, event_index: u32) -> bool {
    env.storage()
        .persistent()
        .has(&Key::Seen(tx_hash.clone(), event_index))
}

pub fn mark_seen(env: &Env, tx_hash: &BytesN<32>, event_index: u32) {
    let key = Key::Seen(tx_hash.clone(), event_index);
    env.storage().persistent().set(&key, &());
    bump_persistent(env, &key);
}

pub fn last_booking(env: &Env) -> Option<(u32, u32)> {
    env.storage().instance().get(&Key::LastBooking)
}

pub fn set_last_booking(env: &Env, cursor: (u32, u32)) {
    env.storage().instance().set(&Key::LastBooking, &cursor);
}

pub fn push_booking(env: &Env, id: u64, booking: Booking) {
    let key = Key::Bookings(id);
    let mut list = bookings(env, id);
    list.push_back(booking);
    env.storage().persistent().set(&key, &list);
    bump_persistent(env, &key);
}

#[cfg(test)]
pub fn clear_instance(env: &Env) {
    let s = env.storage().instance();
    for key in [
        Key::Merchant,
        Key::Token,
        Key::InvoiceCount,
        Key::TotalHeld,
        Key::LastBooking,
    ] {
        s.remove(&key);
    }
}

#[cfg(test)]
pub fn stored_parties(env: &Env) -> (Address, Address) {
    (merchant(env).expect("merchant"), token(env).expect("token"))
}

#[cfg(test)]
pub fn invoice_ttl(env: &Env, id: u64) -> u32 {
    use soroban_sdk::testutils::storage::Persistent as _;
    env.storage().persistent().get_ttl(&Key::Invoice(id))
}
