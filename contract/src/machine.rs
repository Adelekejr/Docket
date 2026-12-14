use crate::error::Error;
use crate::types::State;

pub const GRACE_PERIOD_SECS: u64 = 259_200;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Position {
    pub state: State,
    pub due: i128,
    pub due_date: u64,
    pub paid: i128,
    pub held: i128,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Event {
    Book { amount: i128, paid_at: u64 },
    Pay { amount: i128, now: u64 },
    RefundSurplus,
    Withdraw,
    Void,
    Expire { now: u64 },
    RefundPaid,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Payout {
    None,
    ToPayer(i128),
    ToMerchant(i128),
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Step {
    pub next: Position,
    pub payout: Payout,
}

pub fn apply(pos: Position, event: Event) -> Result<Step, Error> {
    match event {
        Event::Book { amount, paid_at } => {
            if !matches!(
                pos.state,
                State::Open | State::PartiallyPaid | State::Paid | State::Overpaid
            ) {
                return Err(Error::WrongState);
            }
            if amount <= 0 {
                return Err(Error::InvalidAmount);
            }
            if paid_at > pos.due_date {
                return Err(Error::LatePayment);
            }
            record(pos, amount)
        }
        Event::Pay { amount, now } => {
            if !matches!(pos.state, State::Open | State::PartiallyPaid) {
                return Err(Error::WrongState);
            }
            if now > pos.due_date {
                return Err(Error::PastDueDate);
            }
            if amount <= 0 {
                return Err(Error::InvalidAmount);
            }
            record(pos, amount)
        }
        Event::RefundSurplus => {
            require(pos.state == State::Overpaid)?;
            let surplus = pos.paid.checked_sub(pos.due).ok_or(Error::Overflow)?;
            let next = Position {
                state: State::Paid,
                paid: pos.due,
                held: pos.due,
                ..pos
            };
            Ok(Step {
                next,
                payout: Payout::ToPayer(surplus),
            })
        }
        Event::Withdraw => {
            require(pos.state == State::Paid)?;
            let next = Position {
                state: State::Settled,
                held: 0,
                ..pos
            };
            Ok(Step {
                next,
                payout: Payout::ToMerchant(pos.held),
            })
        }
        Event::Void => {
            require(matches!(pos.state, State::Open | State::PartiallyPaid))?;
            Ok(mark(pos, State::Voided))
        }
        Event::Expire { now } => {
            require(matches!(pos.state, State::Open | State::PartiallyPaid))?;
            let deadline = pos
                .due_date
                .checked_add(GRACE_PERIOD_SECS)
                .ok_or(Error::Overflow)?;
            if now <= deadline {
                return Err(Error::NotYetExpired);
            }
            Ok(mark(pos, State::Expired))
        }
        Event::RefundPaid => {
            require(matches!(pos.state, State::Voided | State::Expired))?;
            if pos.held <= 0 {
                return Err(Error::NothingHeld);
            }
            let next = Position { held: 0, ..pos };
            Ok(Step {
                next,
                payout: Payout::ToPayer(pos.held),
            })
        }
    }
}

fn require(allowed: bool) -> Result<(), Error> {
    if allowed {
        Ok(())
    } else {
        Err(Error::WrongState)
    }
}

fn mark(pos: Position, state: State) -> Step {
    Step {
        next: Position { state, ..pos },
        payout: Payout::None,
    }
}

fn record(pos: Position, amount: i128) -> Result<Step, Error> {
    let paid = pos.paid.checked_add(amount).ok_or(Error::Overflow)?;
    let held = pos.held.checked_add(amount).ok_or(Error::Overflow)?;
    let state = if paid < pos.due {
        State::PartiallyPaid
    } else if paid == pos.due {
        State::Paid
    } else {
        State::Overpaid
    };
    Ok(Step {
        next: Position {
            state,
            paid,
            held,
            ..pos
        },
        payout: Payout::None,
    })
}
