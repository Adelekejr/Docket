use crate::error::Error;
use crate::types::State;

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
    Pay { amount: i128, now: u64 },
}

pub fn apply(pos: Position, event: Event) -> Result<Position, Error> {
    match event {
        Event::Pay { amount, now } => {
            if !matches!(pos.state, State::Open | State::PartiallyPaid) {
                return Err(Error::WrongState);
            }
            if now > pos.due_date {
                return Err(Error::PastDueDate);
            }
            record(pos, amount)
        }
    }
}

fn record(pos: Position, amount: i128) -> Result<Position, Error> {
    if amount <= 0 {
        return Err(Error::InvalidAmount);
    }
    let paid = pos.paid.checked_add(amount).ok_or(Error::Overflow)?;
    let held = pos.held.checked_add(amount).ok_or(Error::Overflow)?;
    Ok(Position {
        state: state_for(paid, pos.due),
        paid,
        held,
        ..pos
    })
}

fn state_for(paid: i128, due: i128) -> State {
    if paid < due {
        State::PartiallyPaid
    } else if paid == due {
        State::Paid
    } else {
        State::Overpaid
    }
}
