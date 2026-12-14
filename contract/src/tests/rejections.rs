use soroban_sdk::String;

use super::fixture::{err, max_batch, Fx, DUE, DUE_DATE};
use crate::{Error, State, MAX_CLIENT_BYTES, MAX_NOTE_BYTES};

const ALL: [State; 7] = [
    State::Open,
    State::PartiallyPaid,
    State::Paid,
    State::Overpaid,
    State::Settled,
    State::Voided,
    State::Expired,
];

fn reject_book_into(state: State) {
    let fx = Fx::new();
    let id = fx.invoice_in(state);
    fx.deposit(&fx.payer, id, 10);
    let entry = fx.entry(id, 10, &fx.payer);
    fx.rejects(err(Error::WrongState), || fx.book(std::vec![entry]));
}

#[test]
fn reject_book_into_voided() {
    reject_book_into(State::Voided);
}

#[test]
fn reject_book_into_settled() {
    reject_book_into(State::Settled);
}

#[test]
fn reject_book_into_expired() {
    reject_book_into(State::Expired);
}

#[test]
fn reject_book_duplicate_event() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 200);
    let entry = fx.entry(id, 100, &fx.payer);
    fx.book(std::vec![entry.clone()]).expect("first booking");
    fx.rejects(err(Error::DuplicateEvent), || {
        fx.book(std::vec![entry.clone()])
    });
}

#[test]
fn reject_book_duplicate_event_in_one_batch() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 200);
    let entry = fx.entry(id, 100, &fx.payer);
    fx.rejects(err(Error::DuplicateEvent), || {
        fx.book(std::vec![entry.clone(), entry.clone()])
    });
}

#[test]
fn reject_book_amount_not_positive() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 100);
    for amount in [0, -1] {
        let entry = fx.entry(id, amount, &fx.payer);
        fx.rejects(err(Error::InvalidAmount), || fx.book(std::vec![entry]));
    }
}

#[test]
fn reject_book_batch_above_unaccounted() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 150);
    let first = fx.entry(id, 100, &fx.payer);
    let second = fx.entry(id, 51, &fx.payer);
    fx.rejects(err(Error::ExceedsUnaccounted), || {
        fx.book(std::vec![first, second])
    });
}

#[test]
fn reject_book_batch_too_large() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 100);
    let entries = (0..=max_batch())
        .map(|_| fx.entry(id, 1, &fx.payer))
        .collect();
    fx.rejects(err(Error::BatchTooLarge), || fx.book(entries));
}

#[test]
fn reject_book_wrong_payer() {
    for state in [State::PartiallyPaid, State::Paid, State::Overpaid] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.deposit(&fx.other, id, 10);
        let entry = fx.entry(id, 10, &fx.other);
        fx.rejects(err(Error::WrongPayer), || fx.book(std::vec![entry]));
    }
}

#[test]
fn reject_pay_amount_not_positive() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    for amount in [0, -5] {
        fx.rejects(err(Error::InvalidAmount), || fx.pay(id, &fx.payer, amount));
    }
}

#[test]
fn reject_withdraw_except_from_paid() {
    for state in ALL.into_iter().filter(|s| *s != State::Paid) {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.rejects(err(Error::WrongState), || fx.withdraw(id));
    }
}

#[test]
fn reject_second_withdraw() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Paid);
    fx.withdraw(id).expect("first withdraw");
    fx.rejects(err(Error::WrongState), || fx.withdraw(id));
}

#[test]
fn reject_refund_surplus_except_from_overpaid() {
    for state in ALL.into_iter().filter(|s| *s != State::Overpaid) {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.rejects(err(Error::WrongState), || fx.refund_surplus(id));
    }
}

#[test]
fn reject_refund_paid_except_from_voided_or_expired() {
    for state in [
        State::Open,
        State::PartiallyPaid,
        State::Paid,
        State::Overpaid,
        State::Settled,
    ] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.rejects(err(Error::WrongState), || fx.refund_paid(id));
    }
}

#[test]
fn reject_refund_paid_when_nothing_held() {
    let fx = Fx::new();
    let voided = fx.create(DUE);
    fx.void(voided).expect("void");
    fx.rejects(err(Error::NothingHeld), || fx.refund_paid(voided));
    let expired = fx.invoice_in(State::Expired);
    fx.refund_paid(expired).expect("first refund");
    fx.rejects(err(Error::NothingHeld), || fx.refund_paid(expired));
}

#[test]
fn reject_expire_before_grace_period() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.advance_to(DUE_DATE + crate::GRACE_PERIOD_SECS);
    fx.rejects(err(Error::NotYetExpired), || fx.expire(id));
}

#[test]
fn reject_expire_from_closed_states() {
    for state in [
        State::Paid,
        State::Overpaid,
        State::Settled,
        State::Voided,
        State::Expired,
    ] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.advance_past_grace();
        fx.rejects(err(Error::WrongState), || fx.expire(id));
    }
}

#[test]
fn reject_void_from_closed_states() {
    for state in [
        State::Paid,
        State::Overpaid,
        State::Settled,
        State::Expired,
        State::Voided,
    ] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.rejects(err(Error::WrongState), || fx.void(id));
    }
}

#[test]
fn reject_return_stray_above_cap() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::PartiallyPaid);
    fx.deposit(&fx.other, id, 30);
    assert_eq!(fx.c.unaccounted(), 30);
    fx.rejects(err(Error::ExceedsUnaccounted), || {
        fx.return_stray(&fx.token_id, 31, &fx.other)
    });
    fx.rejects(err(Error::InvalidAmount), || {
        fx.return_stray(&fx.token_id, 0, &fx.other)
    });
}

#[test]
fn reject_create_invoice_bad_amount() {
    let fx = Fx::new();
    for due in [0, -1] {
        fx.rejects(err(Error::InvalidAmount), || fx.try_create(due, DUE_DATE));
    }
}

#[test]
fn reject_create_invoice_bad_due_date() {
    let fx = Fx::new();
    let now = fx.now();
    for due_date in [now, now - 1] {
        fx.rejects(err(Error::InvalidDueDate), || fx.try_create(DUE, due_date));
    }
}

#[test]
fn reject_create_invoice_text_too_long() {
    let fx = Fx::new();
    let long = |n: u32| String::from_str(&fx.env, &"x".repeat(n as usize));
    let ok = String::from_str(&fx.env, "Mira Kovač");
    let cases = [
        (long(MAX_CLIENT_BYTES + 1), ok.clone()),
        (ok.clone(), long(MAX_NOTE_BYTES + 1)),
    ];
    for (client, note) in cases {
        fx.rejects(err(Error::TextTooLong), || {
            super::fixture::flat(fx.c.try_create_invoice(&client, &note, &DUE, &DUE_DATE))
        });
    }
    let at_cap = fx.c.create_invoice(
        &long(MAX_CLIENT_BYTES),
        &long(MAX_NOTE_BYTES),
        &DUE,
        &DUE_DATE,
    );
    assert_eq!(at_cap, 1);
}

#[test]
fn reject_unknown_invoice_on_every_call() {
    let fx = Fx::new();
    fx.create(DUE);
    let unknown = 2;
    let e = err(Error::UnknownInvoice);
    fx.deposit(&fx.payer, unknown, 10);
    let entry = fx.entry(unknown, 10, &fx.payer);
    fx.rejects(e, || fx.book(std::vec![entry]));
    fx.rejects(e, || fx.pay(unknown, &fx.payer, 10));
    fx.rejects(e, || fx.refund_surplus(unknown));
    fx.rejects(e, || fx.withdraw(unknown));
    fx.rejects(e, || fx.refund_paid(unknown));
    fx.rejects(e, || fx.void(unknown));
    fx.rejects(e, || fx.expire(unknown));
    fx.rejects(e, || super::fixture::flat(fx.c.try_extend_ttl(&unknown)));
    fx.rejects(e, || super::fixture::flat(fx.c.try_invoice(&unknown)));
    fx.rejects(e, || super::fixture::flat(fx.c.try_bookings(&unknown)));
}
