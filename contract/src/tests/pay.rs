use soroban_sdk::testutils::Address as _;
use soroban_sdk::Address;

use super::fixture::{err, Fail, Fx, DUE, DUE_DATE, FUNDS};
use crate::{Error, Source, State};

fn pay_row(from: State, amount: i128, to: State, paid: i128) {
    let fx = Fx::new();
    let id = fx.invoice_in(from);
    let payer_before = fx.bal(&fx.payer);
    let contract_before = fx.contract_bal();
    fx.pay(id, &fx.payer, amount).expect("pay");
    let inv = fx.inv(id);
    assert_eq!(inv.state, to);
    assert_eq!((inv.paid, inv.held), (paid, paid));
    assert_eq!(inv.payer, Some(fx.payer.clone()));
    assert_eq!(fx.bal(&fx.payer), payer_before - amount);
    assert_eq!(fx.contract_bal(), contract_before + amount);
    let last = fx.c.bookings(&id).last().expect("booking");
    assert_eq!(last.source, Source::Pay);
    assert_eq!((last.tx_hash, last.event_index), (None, None));
    fx.assert_invariants();
}

#[test]
fn pay_row_10() {
    pay_row(State::Open, 100, State::PartiallyPaid, 100);
}

#[test]
fn pay_row_11() {
    pay_row(State::Open, DUE, State::Paid, DUE);
}

#[test]
fn pay_row_12() {
    pay_row(State::Open, 300, State::Overpaid, 300);
}

#[test]
fn pay_row_13() {
    pay_row(State::PartiallyPaid, 50, State::PartiallyPaid, 150);
}

#[test]
fn pay_row_14() {
    pay_row(State::PartiallyPaid, 150, State::Paid, DUE);
}

#[test]
fn pay_row_15() {
    pay_row(State::PartiallyPaid, 170, State::Overpaid, 270);
}

#[test]
fn pay_overpay_then_refund_surplus() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.pay(id, &fx.payer, DUE + 40).expect("overpay");
    assert_eq!(fx.inv(id).state, State::Overpaid);
    fx.assert_invariants();
    fx.refund_surplus(id).expect("refund_surplus");
    let inv = fx.inv(id);
    assert_eq!(inv.state, State::Paid);
    assert_eq!((inv.paid, inv.held), (DUE, DUE));
    assert_eq!(fx.bal(&fx.payer), FUNDS - DUE);
    fx.assert_invariants();
}

fn pay_then_close_then_refund(close: impl FnOnce(&Fx, u64)) {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.pay(id, &fx.payer, 100).expect("pay");
    close(&fx, id);
    fx.assert_invariants();
    fx.refund_paid(id).expect("refund_paid");
    assert_eq!(fx.bal(&fx.payer), FUNDS);
    assert_eq!(fx.inv(id).held, 0);
    assert_eq!(fx.total_held(), 0);
    fx.assert_invariants();
}

#[test]
fn pay_then_void_then_refund_paid() {
    pay_then_close_then_refund(|fx, id| fx.void(id).expect("void"));
}

#[test]
fn pay_then_expire_then_refund_paid() {
    pay_then_close_then_refund(|fx, id| {
        fx.advance_past_grace();
        fx.expire(id).expect("expire");
    });
}

fn mixed(pay_first: bool) -> Fx {
    let fx = Fx::new();
    let id = fx.create(DUE);
    if pay_first {
        fx.pay(id, &fx.payer, 100).expect("pay");
        fx.deposit_book(id, 150, &fx.payer).expect("book");
    } else {
        fx.deposit_book(id, 100, &fx.payer).expect("book");
        fx.pay(id, &fx.payer, 150).expect("pay");
    }
    let inv = fx.inv(id);
    assert_eq!(inv.state, State::Paid);
    assert_eq!((inv.paid, inv.held), (DUE, DUE));
    assert_eq!(fx.total_held(), DUE);
    let sources: std::vec::Vec<Source> = fx.c.bookings(&id).iter().map(|b| b.source).collect();
    let expected = if pay_first {
        [Source::Pay, Source::Book]
    } else {
        [Source::Book, Source::Pay]
    };
    assert_eq!(sources, expected);
    fx.assert_invariants();
    fx
}

#[test]
fn pay_then_book_mixed_same_payer() {
    mixed(true);
}

#[test]
fn book_then_pay_mixed_same_payer() {
    mixed(false);
}

#[test]
fn reject_book_after_pay_wrong_payer() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.pay(id, &fx.payer, 100).expect("pay");
    fx.deposit(&fx.other, id, 50);
    let entry = fx.entry(id, 50, &fx.other);
    fx.rejects(err(Error::WrongPayer), || fx.book(std::vec![entry]));
}

#[test]
fn reject_pay_after_book_wrong_payer() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit_book(id, 100, &fx.payer).expect("book");
    fx.rejects(err(Error::WrongPayer), || fx.pay(id, &fx.other, 50));
}

#[test]
fn reject_pay_after_due_date() {
    for state in [State::Open, State::PartiallyPaid] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.advance_to(DUE_DATE + 1);
        fx.rejects(err(Error::PastDueDate), || fx.pay(id, &fx.payer, 10));
    }
}

#[test]
fn pay_on_due_date_is_allowed() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.advance_to(DUE_DATE);
    fx.pay(id, &fx.payer, DUE).expect("pay at due date");
    fx.assert_invariants();
}

#[test]
fn reject_pay_wrong_payer() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.rejects(err(Error::WrongPayer), || fx.pay(id, &fx.other, 10));
}

#[test]
fn reject_pay_on_each_closed_state() {
    for state in [
        State::Paid,
        State::Overpaid,
        State::Settled,
        State::Voided,
        State::Expired,
    ] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.rejects(err(Error::WrongState), || fx.pay(id, &fx.payer, 10));
    }
}

#[test]
fn reject_pay_failed_transfer_reverts_everything() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    let broke = Address::generate(&fx.env);
    fx.rejects(Fail::Host, || fx.pay(id, &broke, DUE));
    assert!(fx.c.bookings(&id).is_empty());
    assert_eq!(fx.inv(id).payer, None);
}

#[test]
fn reject_pay_overflow() {
    let fx = Fx::new();
    let id = fx.create(i128::MAX);
    fx.pay(id, &fx.payer, 1).expect("first pay");
    fx.rejects(err(Error::Overflow), || fx.pay(id, &fx.payer, i128::MAX));
}

#[test]
fn pay_transfer_is_not_a_stray() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    assert_eq!(fx.c.unaccounted(), 0);
    fx.pay(id, &fx.payer, 100).expect("pay");
    assert_eq!(fx.c.unaccounted(), 0);
    fx.pay(id, &fx.payer, 200).expect("overpay");
    assert_eq!(fx.c.unaccounted(), 0);
    fx.assert_invariants();
}
