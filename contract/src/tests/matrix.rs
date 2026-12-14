use super::fixture::{err, Fx, R};
use crate::{Error, State};

#[derive(Clone, Copy, Debug)]
enum Call {
    Book,
    Pay,
    RefundSurplus,
    Withdraw,
    Void,
    Expire,
    RefundPaid,
}

const CALLS: [Call; 7] = [
    Call::Book,
    Call::Pay,
    Call::RefundSurplus,
    Call::Withdraw,
    Call::Void,
    Call::Expire,
    Call::RefundPaid,
];

/// The state-by-call table from docs/STATE-MACHINE.md. `true` = allowed.
const TABLE: [(State, [bool; 7]); 7] = [
    (State::Open, [true, true, false, false, true, true, false]),
    (
        State::PartiallyPaid,
        [true, true, false, false, true, true, false],
    ),
    (State::Paid, [true, false, false, true, false, false, false]),
    (
        State::Overpaid,
        [true, false, true, false, false, false, false],
    ),
    (
        State::Settled,
        [false, false, false, false, false, false, false],
    ),
    (
        State::Voided,
        [false, false, false, false, false, false, true],
    ),
    (
        State::Expired,
        [false, false, false, false, false, false, true],
    ),
];

fn run(fx: &Fx, id: u64, call: Call) -> R<()> {
    match call {
        Call::Book => fx.deposit_book(id, 10, &fx.payer),
        Call::Pay => fx.pay(id, &fx.payer, 10),
        Call::RefundSurplus => fx.refund_surplus(id),
        Call::Withdraw => fx.withdraw(id),
        Call::Void => fx.void(id),
        Call::Expire => {
            fx.advance_past_grace();
            fx.expire(id)
        }
        Call::RefundPaid => fx.refund_paid(id),
    }
}

#[test]
fn state_by_call_matrix() {
    let mut cells = 0;
    for (state, row) in TABLE {
        for (call, allowed) in CALLS.into_iter().zip(row) {
            let fx = Fx::new();
            let id = fx.invoice_in(state);
            let result = run(&fx, id, call);
            if allowed {
                assert_eq!(result, Ok(()), "{state:?} x {call:?} should be allowed");
            } else {
                assert_eq!(
                    result,
                    Err(err(Error::WrongState)),
                    "{state:?} x {call:?} should be rejected"
                );
            }
            fx.assert_invariants();
            cells += 1;
        }
    }
    assert_eq!(cells, 49);
}
