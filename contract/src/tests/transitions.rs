use super::fixture::{Fx, DUE, DUE_DATE, FUNDS, START};
use crate::State;

struct Expect {
    state: State,
    paid: i128,
    held: i128,
    payer_spent: i128,
    contract: i128,
}

fn check(fx: &Fx, id: u64, e: Expect) {
    let inv = fx.inv(id);
    assert_eq!(inv.state, e.state);
    assert_eq!(inv.paid, e.paid);
    assert_eq!(inv.held, e.held);
    assert_eq!(fx.bal(&fx.payer), FUNDS - e.payer_spent);
    assert_eq!(fx.contract_bal(), e.contract);
    if e.paid > 0 {
        assert_eq!(inv.payer, Some(fx.payer.clone()));
    }
    fx.assert_invariants();
}

fn book_from(fx: &Fx, state: State, amount: i128, to: Expect) {
    let id = fx.invoice_in(state);
    let before_spent = FUNDS - fx.bal(&fx.payer);
    fx.deposit_book(id, amount, &fx.payer).expect("book");
    assert_eq!(FUNDS - fx.bal(&fx.payer), before_spent + amount);
    check(fx, id, to);
}

fn pay_from(fx: &Fx, state: State, amount: i128, to: Expect) {
    let id = fx.invoice_in(state);
    fx.pay(id, &fx.payer, amount).expect("pay");
    check(fx, id, to);
}

fn exp(state: State, paid: i128, held: i128, payer_spent: i128, contract: i128) -> Expect {
    Expect {
        state,
        paid,
        held,
        payer_spent,
        contract,
    }
}

#[test]
fn t01_create_invoice_opens() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    assert_eq!(id, 1);
    let inv = fx.inv(id);
    assert_eq!(inv.state, State::Open);
    assert_eq!(
        (inv.due, inv.due_date, inv.created_at),
        (DUE, DUE_DATE, START)
    );
    assert_eq!(inv.payer, None);
    assert_eq!(fx.total_held(), 0);
    assert_eq!(fx.c.invoice_count(), 1);
    assert_eq!(fx.create(DUE), 2);
    check(&fx, id, exp(State::Open, 0, 0, 0, 0));
}

#[test]
fn t02_book_open_to_partially_paid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::Open,
        100,
        exp(State::PartiallyPaid, 100, 100, 100, 100),
    );
}

#[test]
fn t03_book_open_to_paid() {
    let fx = Fx::new();
    book_from(&fx, State::Open, DUE, exp(State::Paid, DUE, DUE, DUE, DUE));
}

#[test]
fn t04_book_open_to_overpaid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::Open,
        300,
        exp(State::Overpaid, 300, 300, 300, 300),
    );
}

#[test]
fn t05_book_partially_paid_stays_partially_paid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::PartiallyPaid,
        50,
        exp(State::PartiallyPaid, 150, 150, 150, 150),
    );
}

#[test]
fn t06_book_partially_paid_to_paid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::PartiallyPaid,
        150,
        exp(State::Paid, DUE, DUE, DUE, DUE),
    );
}

#[test]
fn t07_book_partially_paid_to_overpaid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::PartiallyPaid,
        170,
        exp(State::Overpaid, 270, 270, 270, 270),
    );
}

#[test]
fn t08_book_paid_to_overpaid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::Paid,
        5,
        exp(State::Overpaid, 255, 255, 255, 255),
    );
}

#[test]
fn t09_book_overpaid_stays_overpaid() {
    let fx = Fx::new();
    book_from(
        &fx,
        State::Overpaid,
        5,
        exp(State::Overpaid, 275, 275, 275, 275),
    );
}

#[test]
fn t10_pay_open_to_partially_paid() {
    let fx = Fx::new();
    pay_from(
        &fx,
        State::Open,
        100,
        exp(State::PartiallyPaid, 100, 100, 100, 100),
    );
}

#[test]
fn t11_pay_open_to_paid() {
    let fx = Fx::new();
    pay_from(&fx, State::Open, DUE, exp(State::Paid, DUE, DUE, DUE, DUE));
}

#[test]
fn t12_pay_open_to_overpaid() {
    let fx = Fx::new();
    pay_from(
        &fx,
        State::Open,
        300,
        exp(State::Overpaid, 300, 300, 300, 300),
    );
}

#[test]
fn t13_pay_partially_paid_stays_partially_paid() {
    let fx = Fx::new();
    pay_from(
        &fx,
        State::PartiallyPaid,
        50,
        exp(State::PartiallyPaid, 150, 150, 150, 150),
    );
}

#[test]
fn t14_pay_partially_paid_to_paid() {
    let fx = Fx::new();
    pay_from(
        &fx,
        State::PartiallyPaid,
        150,
        exp(State::Paid, DUE, DUE, DUE, DUE),
    );
}

#[test]
fn t15_pay_partially_paid_to_overpaid() {
    let fx = Fx::new();
    pay_from(
        &fx,
        State::PartiallyPaid,
        170,
        exp(State::Overpaid, 270, 270, 270, 270),
    );
}

#[test]
fn t16_refund_surplus_overpaid_to_paid() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Overpaid);
    fx.refund_surplus(id).expect("refund_surplus");
    check(&fx, id, exp(State::Paid, DUE, DUE, DUE, DUE));
}

#[test]
fn t17_withdraw_paid_to_settled() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Paid);
    fx.withdraw(id).expect("withdraw");
    assert_eq!(fx.bal(&fx.merchant), DUE);
    check(&fx, id, exp(State::Settled, DUE, 0, DUE, 0));
}

#[test]
fn t18_void_open() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Open);
    fx.void(id).expect("void");
    check(&fx, id, exp(State::Voided, 0, 0, 0, 0));
}

#[test]
fn t19_void_partially_paid() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.void(id).expect("void");
    check(&fx, id, exp(State::Voided, 100, 100, 100, 100));
}

#[test]
fn t20_expire_open() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Open);
    fx.advance_past_grace();
    fx.expire(id).expect("expire");
    check(&fx, id, exp(State::Expired, 0, 0, 0, 0));
}

#[test]
fn t21_expire_partially_paid() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.advance_past_grace();
    fx.expire(id).expect("expire");
    check(&fx, id, exp(State::Expired, 100, 100, 100, 100));
}

#[test]
fn t22_refund_paid_from_voided() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Voided);
    fx.refund_paid(id).expect("refund_paid");
    check(&fx, id, exp(State::Voided, 100, 0, 0, 0));
}

#[test]
fn t23_refund_paid_from_expired() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Expired);
    fx.refund_paid(id).expect("refund_paid");
    check(&fx, id, exp(State::Expired, 100, 0, 0, 0));
}
