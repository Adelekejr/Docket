use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{token, Address, IntoVal, String, Symbol, Val, Vec};

use super::fixture::{err, flat, Fail, Fx, DUE, DUE_DATE};
use crate::{storage, Error, State};

#[test]
fn withdraw_by_anyone_pays_only_the_merchant() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Paid);
    fx.env.set_auths(&[]);
    let other_before = fx.bal(&fx.other);
    fx.withdraw(id).expect("anyone may withdraw");
    assert_eq!(fx.bal(&fx.merchant), DUE);
    assert_eq!(fx.bal(&fx.other), other_before);
    fx.assert_invariants();
}

#[test]
fn init_twice_rejected_and_parties_immutable() {
    let fx = Fx::new();
    let parties = || {
        fx.env
            .as_contract(&fx.id, || storage::stored_parties(&fx.env))
    };
    let before = parties();
    let args: Vec<Val> = (fx.other.clone(), fx.other.clone()).into_val(&fx.env);
    let again = fx.env.try_invoke_contract::<(), Error>(
        &fx.id,
        &Symbol::new(&fx.env, "__constructor"),
        args,
    );
    assert!(again.is_err());
    assert_eq!(parties(), before);
    assert_eq!(before, (fx.merchant.clone(), fx.token_id.clone()));
}

#[test]
fn every_call_on_uninitialised_contract_rejected() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    let entry = fx.entry(id, 1, &fx.payer);
    fx.env
        .as_contract(&fx.id, || storage::clear_instance(&fx.env));
    let e = Err(err(Error::NotInitialized));
    let c = &fx.c;
    let s = String::from_str(&fx.env, "Northwind Print");
    assert_eq!(
        flat(c.try_create_invoice(&s, &s, &DUE, &DUE_DATE)),
        e.map(|_: ()| 0)
    );
    assert_eq!(fx.pay(id, &fx.payer, 1), e);
    assert_eq!(fx.book(std::vec![entry]), e);
    assert_eq!(fx.refund_surplus(id), e);
    assert_eq!(fx.withdraw(id), e);
    assert_eq!(fx.refund_paid(id), e);
    assert_eq!(fx.void(id), e);
    assert_eq!(fx.expire(id), e);
    assert_eq!(fx.return_stray(&fx.token_id, 1, &fx.other), e);
    assert_eq!(flat(c.try_extend_ttl(&id)), e);
    assert!(flat(c.try_invoice(&id)) == Err(err(Error::NotInitialized)));
    assert!(flat(c.try_bookings(&id)) == Err(err(Error::NotInitialized)));
    assert_eq!(flat(c.try_invoice_count()), Err(err(Error::NotInitialized)));
    assert_eq!(flat(c.try_last_booking()), Err(err(Error::NotInitialized)));
    assert_eq!(flat(c.try_unaccounted()), Err(err(Error::NotInitialized)));
}

#[test]
fn no_payout_above_held_and_no_cross_invoice_spend() {
    let fx = Fx::new();
    let paid = fx.invoice_in(State::Paid);
    let short = fx.invoice_in(State::PartiallyPaid);
    fx.deposit(&fx.other, 99, 40);
    assert_eq!(fx.contract_bal(), DUE + 100 + 40);
    fx.withdraw(paid).expect("withdraw");
    assert_eq!(fx.contract_bal(), 100 + 40);
    assert_eq!(fx.inv(short).held, 100);
    fx.rejects(err(Error::WrongState), || fx.withdraw(paid));
    fx.void(short).expect("void");
    fx.refund_paid(short).expect("refund_paid");
    assert_eq!(fx.contract_bal(), 40);
    fx.rejects(err(Error::NothingHeld), || fx.refund_paid(short));
    fx.rejects(err(Error::ExceedsUnaccounted), || {
        fx.return_stray(&fx.token_id, 41, &fx.other)
    });
    fx.assert_invariants();
}

#[test]
fn wrong_token_deposit_only_moves_with_return_stray() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.env.mock_all_auths();
    let admin = Address::generate(&fx.env);
    let foreign = fx.env.register_stellar_asset_contract_v2(admin).address();
    token::StellarAssetClient::new(&fx.env, &foreign).mint(&fx.other, &500);
    let foreign_token = token::TokenClient::new(&fx.env, &foreign);
    let to = soroban_sdk::MuxedAddress::from(&fx.id);
    foreign_token.transfer(&fx.other, &to, &500);
    assert_eq!(fx.total_held(), 100);
    assert_eq!(fx.inv(id).held, 100);
    assert_eq!(fx.c.unaccounted(), 0);
    let entry = fx.entry(id, 500, &fx.payer);
    fx.rejects(err(Error::ExceedsUnaccounted), || fx.book(std::vec![entry]));
    fx.rejects(Fail::Host, || fx.return_stray(&foreign, 501, &fx.other));
    fx.return_stray(&foreign, 500, &fx.other)
        .expect("return foreign token in full");
    assert_eq!(foreign_token.balance(&fx.other), 500);
    assert_eq!(fx.total_held(), 100);
    fx.assert_invariants();
}

#[test]
fn duplicate_wrong_payer_and_late_rules_hold() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 200);
    let entry = fx.entry(id, 100, &fx.payer);
    fx.book(std::vec![entry.clone()]).expect("book");
    fx.rejects(err(Error::DuplicateEvent), || fx.book(std::vec![entry]));
    let stranger = fx.entry(id, 10, &fx.other);
    fx.rejects(err(Error::WrongPayer), || fx.book(std::vec![stranger]));
    fx.rejects(err(Error::WrongPayer), || fx.pay(id, &fx.other, 10));
    let mut late = fx.entry(id, 10, &fx.payer);
    late.paid_at = DUE_DATE + 1;
    fx.rejects(err(Error::LatePayment), || fx.book(std::vec![late]));
    fx.advance_to(DUE_DATE + 1);
    fx.rejects(err(Error::PastDueDate), || fx.pay(id, &fx.payer, 10));
}

#[test]
fn overflow_is_an_error_never_a_wrap() {
    let fx = Fx::new();
    let big = fx.create(i128::MAX);
    fx.pay(big, &fx.payer, 10).expect("pay");
    fx.deposit(&fx.payer, big, 10);
    let entry = fx.entry(big, i128::MAX, &fx.payer);
    fx.rejects(err(Error::Overflow), || fx.book(std::vec![entry]));
    fx.rejects(err(Error::Overflow), || fx.pay(big, &fx.payer, i128::MAX));
    let far = fx.try_create(DUE, u64::MAX).expect("create");
    fx.advance_to(u64::MAX);
    fx.rejects(err(Error::Overflow), || fx.expire(far));
}

#[test]
fn ttl_bump_keeps_records_and_archived_never_reads_as_state() {
    let fx = Fx::new();
    let forgotten = fx.invoice_in(State::PartiallyPaid);
    let kept = fx.invoice_in(State::PartiallyPaid);
    let ttl = |id| {
        fx.env
            .as_contract(&fx.id, || storage::invoice_ttl(&fx.env, id))
    };
    let start = fx.env.ledger().sequence();
    assert_eq!(ttl(kept), storage::TTL_EXTEND_TO);
    fx.env
        .ledger()
        .with_mut(|l| l.sequence_number = start + 100_000);
    fx.c.extend_ttl(&kept);
    assert_eq!(ttl(kept), storage::TTL_EXTEND_TO);
    assert_eq!(ttl(forgotten), storage::TTL_EXTEND_TO - 100_000);
    let before = fx.snapshot();
    fx.env
        .ledger()
        .with_mut(|l| l.sequence_number = start + storage::TTL_EXTEND_TO + 1);
    assert!(ttl(kept) > 0);
    // The forgotten invoice is past its TTL (archived). Since protocol 23 a call
    // that touches it restores it in the same transaction, so it reads back
    // exactly as stored: never as a default, never as Settled.
    assert_eq!(fx.snapshot(), before);
    assert_eq!(fx.inv(forgotten).state, State::PartiallyPaid);
    assert_eq!(fx.c.bookings(&forgotten).len(), 1);
    assert_eq!(flat(fx.c.try_invoice(&99)), Err(err(Error::UnknownInvoice)));
    fx.assert_invariants();
}
