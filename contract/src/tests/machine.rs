use crate::error::Error;
use crate::machine::{apply, Event, Payout, Position, Step, GRACE_PERIOD_SECS};
use crate::types::State;

const DUE: i128 = 100;
const DUE_DATE: u64 = 10_000;

fn pos(state: State, paid: i128, held: i128) -> Position {
    Position {
        state,
        due: DUE,
        due_date: DUE_DATE,
        paid,
        held,
    }
}

fn book(amount: i128) -> Event {
    Event::Book {
        amount,
        paid_at: DUE_DATE,
    }
}

fn pay(amount: i128) -> Event {
    Event::Pay {
        amount,
        now: DUE_DATE,
    }
}

fn expire() -> Event {
    Event::Expire {
        now: DUE_DATE + GRACE_PERIOD_SECS + 1,
    }
}

fn ok(from: Position, event: Event) -> Step {
    apply(from, event).expect("transition should be allowed")
}

#[test]
fn allowed_rows_2_to_23() {
    let rows: [(u32, Position, Event, Position, Payout); 22] = [
        (
            2,
            pos(State::Open, 0, 0),
            book(40),
            pos(State::PartiallyPaid, 40, 40),
            Payout::None,
        ),
        (
            3,
            pos(State::Open, 0, 0),
            book(100),
            pos(State::Paid, 100, 100),
            Payout::None,
        ),
        (
            4,
            pos(State::Open, 0, 0),
            book(130),
            pos(State::Overpaid, 130, 130),
            Payout::None,
        ),
        (
            5,
            pos(State::PartiallyPaid, 40, 40),
            book(20),
            pos(State::PartiallyPaid, 60, 60),
            Payout::None,
        ),
        (
            6,
            pos(State::PartiallyPaid, 40, 40),
            book(60),
            pos(State::Paid, 100, 100),
            Payout::None,
        ),
        (
            7,
            pos(State::PartiallyPaid, 40, 40),
            book(70),
            pos(State::Overpaid, 110, 110),
            Payout::None,
        ),
        (
            8,
            pos(State::Paid, 100, 100),
            book(5),
            pos(State::Overpaid, 105, 105),
            Payout::None,
        ),
        (
            9,
            pos(State::Overpaid, 105, 105),
            book(5),
            pos(State::Overpaid, 110, 110),
            Payout::None,
        ),
        (
            10,
            pos(State::Open, 0, 0),
            pay(40),
            pos(State::PartiallyPaid, 40, 40),
            Payout::None,
        ),
        (
            11,
            pos(State::Open, 0, 0),
            pay(100),
            pos(State::Paid, 100, 100),
            Payout::None,
        ),
        (
            12,
            pos(State::Open, 0, 0),
            pay(130),
            pos(State::Overpaid, 130, 130),
            Payout::None,
        ),
        (
            13,
            pos(State::PartiallyPaid, 40, 40),
            pay(20),
            pos(State::PartiallyPaid, 60, 60),
            Payout::None,
        ),
        (
            14,
            pos(State::PartiallyPaid, 40, 40),
            pay(60),
            pos(State::Paid, 100, 100),
            Payout::None,
        ),
        (
            15,
            pos(State::PartiallyPaid, 40, 40),
            pay(70),
            pos(State::Overpaid, 110, 110),
            Payout::None,
        ),
        (
            16,
            pos(State::Overpaid, 130, 130),
            Event::RefundSurplus,
            pos(State::Paid, 100, 100),
            Payout::ToPayer(30),
        ),
        (
            17,
            pos(State::Paid, 100, 100),
            Event::Withdraw,
            pos(State::Settled, 100, 0),
            Payout::ToMerchant(100),
        ),
        (
            18,
            pos(State::Open, 0, 0),
            Event::Void,
            pos(State::Voided, 0, 0),
            Payout::None,
        ),
        (
            19,
            pos(State::PartiallyPaid, 40, 40),
            Event::Void,
            pos(State::Voided, 40, 40),
            Payout::None,
        ),
        (
            20,
            pos(State::Open, 0, 0),
            expire(),
            pos(State::Expired, 0, 0),
            Payout::None,
        ),
        (
            21,
            pos(State::PartiallyPaid, 40, 40),
            expire(),
            pos(State::Expired, 40, 40),
            Payout::None,
        ),
        (
            22,
            pos(State::Voided, 40, 40),
            Event::RefundPaid,
            pos(State::Voided, 40, 0),
            Payout::ToPayer(40),
        ),
        (
            23,
            pos(State::Expired, 40, 40),
            Event::RefundPaid,
            pos(State::Expired, 40, 0),
            Payout::ToPayer(40),
        ),
    ];
    for (row, from, event, to, payout) in rows {
        let step = ok(from, event);
        assert_eq!(step.next, to, "row {row}");
        assert_eq!(step.payout, payout, "row {row}");
    }
}

#[test]
fn wrong_state_everywhere_the_table_forbids() {
    let states = [
        pos(State::Open, 0, 0),
        pos(State::PartiallyPaid, 40, 40),
        pos(State::Paid, 100, 100),
        pos(State::Overpaid, 130, 130),
        pos(State::Settled, 100, 0),
        pos(State::Voided, 40, 40),
        pos(State::Expired, 40, 40),
    ];
    let events = [
        book(1),
        pay(1),
        Event::RefundSurplus,
        Event::Withdraw,
        Event::Void,
        expire(),
        Event::RefundPaid,
    ];
    let allowed = [
        [true, true, false, false, true, true, false],
        [true, true, false, false, true, true, false],
        [true, false, false, true, false, false, false],
        [true, false, true, false, false, false, false],
        [false, false, false, false, false, false, false],
        [false, false, false, false, false, false, true],
        [false, false, false, false, false, false, true],
    ];
    for (s, from) in states.iter().enumerate() {
        for (e, event) in events.iter().enumerate() {
            let result = apply(*from, *event);
            if allowed[s][e] {
                assert!(result.is_ok(), "state {s} event {e}");
            } else {
                assert_eq!(result, Err(Error::WrongState), "state {s} event {e}");
            }
        }
    }
}

#[test]
fn guards() {
    let open = pos(State::Open, 0, 0);
    assert_eq!(apply(open, book(0)), Err(Error::InvalidAmount));
    assert_eq!(apply(open, book(-1)), Err(Error::InvalidAmount));
    assert_eq!(apply(open, pay(0)), Err(Error::InvalidAmount));
    assert_eq!(
        apply(
            open,
            Event::Book {
                amount: 1,
                paid_at: DUE_DATE + 1
            }
        ),
        Err(Error::LatePayment)
    );
    assert_eq!(
        apply(
            open,
            Event::Pay {
                amount: 1,
                now: DUE_DATE + 1
            }
        ),
        Err(Error::PastDueDate)
    );
    assert_eq!(
        apply(
            open,
            Event::Expire {
                now: DUE_DATE + GRACE_PERIOD_SECS
            }
        ),
        Err(Error::NotYetExpired)
    );
    assert_eq!(
        apply(pos(State::Voided, 0, 0), Event::RefundPaid),
        Err(Error::NothingHeld)
    );
    assert_eq!(
        apply(pos(State::PartiallyPaid, 40, 40), book(i128::MAX)),
        Err(Error::Overflow)
    );
    let far = Position {
        due_date: u64::MAX,
        ..open
    };
    assert_eq!(
        apply(far, Event::Expire { now: u64::MAX }),
        Err(Error::Overflow)
    );
}

#[test]
fn surplus_is_derived_from_paid() {
    let step = ok(pos(State::Paid, 100, 100), book(20));
    assert_eq!(step.next.paid - step.next.due, 20);
    let back = ok(step.next, Event::RefundSurplus);
    assert_eq!(back.payout, Payout::ToPayer(20));
    assert_eq!((back.next.paid, back.next.held), (DUE, DUE));
}
