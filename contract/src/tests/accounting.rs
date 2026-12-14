use super::fixture::{err, Fx, DUE, FUNDS};
use crate::{Error, State};

#[test]
fn book_overpay_paths_derive_surplus() {
    let rows = [
        (4, State::Open, 300),
        (7, State::PartiallyPaid, 170),
        (8, State::Paid, 5),
        (9, State::Overpaid, 5),
    ];
    for (row, state, amount) in rows {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        fx.deposit_book(id, amount, &fx.payer).expect("book");
        let inv = fx.inv(id);
        assert_eq!(inv.state, State::Overpaid, "row {row}");
        assert!(inv.paid > inv.due, "row {row}");
        assert_eq!(inv.held, inv.paid, "row {row}");
        let surplus = inv.paid - inv.due;
        assert!(surplus > 0, "row {row}");
        fx.assert_invariants();
    }
}

#[test]
fn refund_surplus_resets_paid_to_due() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit_book(id, DUE + 70, &fx.payer).expect("book");
    let payer_before = fx.bal(&fx.payer);
    fx.refund_surplus(id).expect("refund_surplus");
    let inv = fx.inv(id);
    assert_eq!((inv.paid, inv.held), (DUE, DUE));
    assert_eq!(fx.bal(&fx.payer), payer_before + 70);
    fx.assert_invariants();
}

#[test]
fn withdraw_leaves_paid_unchanged() {
    let fx = Fx::new();
    let id = fx.invoice_in(State::Paid);
    fx.withdraw(id).expect("withdraw");
    let inv = fx.inv(id);
    assert_eq!((inv.paid, inv.held), (DUE, 0));
    fx.assert_invariants();
}

#[test]
fn refund_paid_leaves_paid_unchanged() {
    for state in [State::Voided, State::Expired] {
        let fx = Fx::new();
        let id = fx.invoice_in(state);
        let paid = fx.inv(id).paid;
        fx.refund_paid(id).expect("refund_paid");
        let inv = fx.inv(id);
        assert_eq!((inv.paid, inv.held), (paid, 0));
        fx.assert_invariants();
    }
}

#[test]
fn total_held_follows_every_row() {
    type Step = fn(&Fx, u64);
    let rows: [(u32, State, Step); 22] = [
        (2, State::Open, |fx, id| {
            fx.deposit_book(id, 100, &fx.payer).unwrap()
        }),
        (3, State::Open, |fx, id| {
            fx.deposit_book(id, DUE, &fx.payer).unwrap()
        }),
        (4, State::Open, |fx, id| {
            fx.deposit_book(id, 300, &fx.payer).unwrap()
        }),
        (5, State::PartiallyPaid, |fx, id| {
            fx.deposit_book(id, 50, &fx.payer).unwrap()
        }),
        (6, State::PartiallyPaid, |fx, id| {
            fx.deposit_book(id, 150, &fx.payer).unwrap()
        }),
        (7, State::PartiallyPaid, |fx, id| {
            fx.deposit_book(id, 170, &fx.payer).unwrap()
        }),
        (8, State::Paid, |fx, id| {
            fx.deposit_book(id, 5, &fx.payer).unwrap()
        }),
        (9, State::Overpaid, |fx, id| {
            fx.deposit_book(id, 5, &fx.payer).unwrap()
        }),
        (10, State::Open, |fx, id| {
            fx.pay(id, &fx.payer, 100).unwrap()
        }),
        (11, State::Open, |fx, id| {
            fx.pay(id, &fx.payer, DUE).unwrap()
        }),
        (12, State::Open, |fx, id| {
            fx.pay(id, &fx.payer, 300).unwrap()
        }),
        (13, State::PartiallyPaid, |fx, id| {
            fx.pay(id, &fx.payer, 50).unwrap()
        }),
        (14, State::PartiallyPaid, |fx, id| {
            fx.pay(id, &fx.payer, 150).unwrap()
        }),
        (15, State::PartiallyPaid, |fx, id| {
            fx.pay(id, &fx.payer, 170).unwrap()
        }),
        (16, State::Overpaid, |fx, id| fx.refund_surplus(id).unwrap()),
        (17, State::Paid, |fx, id| fx.withdraw(id).unwrap()),
        (18, State::Open, |fx, id| fx.void(id).unwrap()),
        (19, State::PartiallyPaid, |fx, id| fx.void(id).unwrap()),
        (20, State::Open, |fx, id| {
            fx.advance_past_grace();
            fx.expire(id).unwrap()
        }),
        (21, State::PartiallyPaid, |fx, id| {
            fx.advance_past_grace();
            fx.expire(id).unwrap()
        }),
        (22, State::Voided, |fx, id| fx.refund_paid(id).unwrap()),
        (23, State::Expired, |fx, id| fx.refund_paid(id).unwrap()),
    ];
    for (row, state, step) in rows {
        let fx = Fx::new();
        let other = fx.invoice_in(State::PartiallyPaid);
        let id = fx.invoice_in(state);
        let (held, total) = (fx.inv(id).held, fx.total_held());
        step(&fx, id);
        let held_delta = fx.inv(id).held - held;
        let total_delta = fx.total_held() - total;
        assert_eq!(total_delta, held_delta, "row {row}");
        if (18..=21).contains(&row) {
            assert_eq!(total_delta, 0, "row {row}");
        }
        assert_eq!(fx.inv(other).held, 100, "row {row}");
        fx.assert_invariants();
    }
    let fx = Fx::new();
    let total = fx.total_held();
    fx.create(DUE);
    assert_eq!(fx.total_held(), total, "row 1");
}

#[test]
fn book_batch_several_entries_one_invoice() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 270);
    let total = fx.total_held();
    let entries = std::vec![
        fx.entry(id, 100, &fx.payer),
        fx.entry(id, 150, &fx.payer),
        fx.entry(id, 20, &fx.payer),
    ];
    fx.book(entries).expect("batch");
    let inv = fx.inv(id);
    assert_eq!(inv.state, State::Overpaid);
    assert_eq!((inv.paid, inv.held), (270, 270));
    assert_eq!(inv.paid - inv.due, 20);
    assert_eq!(fx.total_held(), total + 270);
    assert_eq!(fx.bal(&fx.payer), FUNDS - 270);
    let states: std::vec::Vec<i128> = fx.c.bookings(&id).iter().map(|b| b.amount).collect();
    assert_eq!(states, [100, 150, 20]);
    fx.assert_invariants();
}

#[test]
fn book_batch_wrong_payer_rejects_whole_batch() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 120);
    fx.deposit(&fx.other, id, 150);
    let entries = std::vec![
        fx.entry(id, 100, &fx.payer),
        fx.entry(id, 150, &fx.other),
        fx.entry(id, 20, &fx.payer),
    ];
    fx.rejects(err(Error::WrongPayer), || fx.book(entries));
    assert_eq!(fx.inv(id).state, State::Open);
}
