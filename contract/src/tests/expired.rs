use super::fixture::{err, Fx, DUE_DATE};
use crate::{Error, State};

fn reject_book_into_expired(from: State) {
    let fx = Fx::new();
    let id = fx.invoice_in(from);
    fx.advance_past_grace();
    fx.expire(id).expect("expire");
    let before = fx.inv(id);
    fx.deposit(&fx.payer, id, 40);
    let entry = fx.entry(id, 40, &fx.payer);
    assert!(entry.paid_at <= DUE_DATE);
    fx.rejects(err(Error::WrongState), || fx.book(std::vec![entry]));
    assert_eq!(fx.inv(id), before);
    assert_eq!(fx.c.unaccounted(), 40);
}

#[test]
fn reject_book_into_expired_from_open() {
    reject_book_into_expired(State::Open);
}

#[test]
fn reject_book_into_expired_from_partially_paid() {
    reject_book_into_expired(State::PartiallyPaid);
}

#[test]
fn expired_deposit_returned_with_return_stray() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Expired);
    fx.deposit(&fx.other, id, 30);
    assert_eq!(fx.c.unaccounted(), 30);
    fx.rejects(err(Error::ExceedsUnaccounted), || {
        fx.return_stray(&fx.token_id, 31, &fx.other)
    });
    let other_before = fx.bal(&fx.other);
    fx.return_stray(&fx.token_id, 30, &fx.other)
        .expect("return_stray");
    assert_eq!(fx.bal(&fx.other), other_before + 30);
    assert_eq!(fx.c.unaccounted(), 0);
    assert_eq!(fx.inv(id).held, 100);
    fx.rejects(err(Error::ExceedsUnaccounted), || {
        fx.return_stray(&fx.token_id, 1, &fx.other)
    });
}

#[test]
fn reject_late_paid_at_all_book_rows() {
    let rows = [
        (2, State::Open, 100),
        (3, State::Open, 250),
        (4, State::Open, 300),
        (5, State::PartiallyPaid, 50),
        (6, State::PartiallyPaid, 150),
        (7, State::PartiallyPaid, 170),
        (8, State::Paid, 5),
        (9, State::Overpaid, 5),
    ];
    for (row, state, amount) in rows {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.deposit(&fx.payer, id, amount);
        let mut entry = fx.entry(id, amount, &fx.payer);
        entry.paid_at = DUE_DATE + 1;
        let before = fx.snapshot();
        assert_eq!(
            fx.book(std::vec![entry]),
            Err(err(Error::LatePayment)),
            "row {row}"
        );
        assert_eq!(fx.snapshot(), before, "row {row}");
        fx.assert_invariants();
    }
}
