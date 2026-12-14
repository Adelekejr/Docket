use std::cell::{Cell, RefCell};
use std::collections::BTreeSet;
use std::vec::Vec as StdVec;

use soroban_sdk::testutils::{Address as _, Ledger, MuxedAddress as _};
use soroban_sdk::{token, Address, BytesN, Env, MuxedAddress, String, Vec};

use crate::{storage, BookEntry, Docket, DocketClient, Error, Invoice, Source, State};
use crate::{GRACE_PERIOD_SECS, MAX_BOOK_BATCH};

pub const START: u64 = 1_000_000;
pub const DUE_DATE: u64 = START + 10_000;
pub const DUE: i128 = 250;
pub const FUNDS: i128 = 1_000_000_000;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Fail {
    Contract(Error),
    Host,
}

pub type R<T> = Result<T, Fail>;

type TryResult<T, C> = Result<Result<T, C>, Result<Error, soroban_sdk::InvokeError>>;

pub fn flat<T, C: core::fmt::Debug>(r: TryResult<T, C>) -> R<T> {
    match r {
        Ok(Ok(v)) => Ok(v),
        Ok(Err(e)) => panic!("conversion error {e:?}"),
        Err(Ok(e)) => Err(Fail::Contract(e)),
        Err(Err(_)) => Err(Fail::Host),
    }
}

pub fn err(e: Error) -> Fail {
    Fail::Contract(e)
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum LastCall {
    Other,
    RefundSurplus,
}

pub struct Fx {
    pub env: Env,
    pub id: Address,
    pub c: DocketClient<'static>,
    pub token: token::TokenClient<'static>,
    pub token_id: Address,
    pub merchant: Address,
    pub payer: Address,
    pub other: Address,
    prev_paid: RefCell<StdVec<i128>>,
    last: Cell<LastCall>,
    next_tx: Cell<u32>,
}

impl Fx {
    /// A contract with every authorisation mocked: the right signer is assumed.
    pub fn new() -> Fx {
        let fx = Fx::bare();
        fx.env.mock_all_auths();
        fx
    }

    /// A contract with no authorisation mocked.
    pub fn bare() -> Fx {
        let env = Env::default();
        env.ledger().with_mut(|l| {
            l.timestamp = START;
            l.sequence_number = 100;
            l.min_persistent_entry_ttl = 120_960;
            l.max_entry_ttl = 3_110_400;
        });
        let admin = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(admin);
        let token_id = sac.address();
        let merchant = Address::generate(&env);
        let payer = Address::generate(&env);
        let other = Address::generate(&env);
        env.mock_all_auths();
        let minter = token::StellarAssetClient::new(&env, &token_id);
        minter.mint(&payer, &FUNDS);
        minter.mint(&other, &FUNDS);
        env.set_auths(&[]);
        let id = env.register(Docket, (merchant.clone(), token_id.clone()));
        Fx {
            c: DocketClient::new(&env, &id),
            token: token::TokenClient::new(&env, &token_id),
            token_id,
            id,
            merchant,
            payer,
            other,
            env,
            prev_paid: RefCell::new(StdVec::new()),
            last: Cell::new(LastCall::Other),
            next_tx: Cell::new(0),
        }
    }

    pub fn now(&self) -> u64 {
        self.env.ledger().timestamp()
    }

    pub fn advance_to(&self, timestamp: u64) {
        self.env.ledger().with_mut(|l| l.timestamp = timestamp);
    }

    pub fn advance_past_grace(&self) {
        self.advance_to(DUE_DATE + GRACE_PERIOD_SECS + 1);
    }

    pub fn create(&self, due: i128) -> u64 {
        self.try_create(due, DUE_DATE).expect("create_invoice")
    }

    pub fn try_create(&self, due: i128, due_date: u64) -> R<u64> {
        self.last.set(LastCall::Other);
        flat(self.c.try_create_invoice(
            &String::from_str(&self.env, "Lumen Bakery Co."),
            &String::from_str(&self.env, "Spring menu prints"),
            &due,
            &due_date,
        ))
    }

    /// A transfer to the invoice's W address, as another wallet would send it.
    pub fn deposit(&self, from: &Address, invoice_id: u64, amount: i128) {
        let to = MuxedAddress::new(self.id.clone(), invoice_id);
        self.env.mock_all_auths();
        self.token.transfer(from, &to, &amount);
    }

    pub fn entry(&self, invoice_id: u64, amount: i128, from: &Address) -> BookEntry {
        let n = self.next_tx.get() + 1;
        self.next_tx.set(n);
        let mut hash = [0u8; 32];
        hash[..4].copy_from_slice(&n.to_be_bytes());
        BookEntry {
            id: invoice_id,
            amount,
            from: from.clone(),
            paid_at: DUE_DATE,
            tx_hash: BytesN::from_array(&self.env, &hash),
            ledger: self.env.ledger().sequence(),
            event_index: 0,
        }
    }

    pub fn book(&self, entries: StdVec<BookEntry>) -> R<()> {
        self.last.set(LastCall::Other);
        let mut list = Vec::new(&self.env);
        for e in entries {
            list.push_back(e);
        }
        flat(self.c.try_book(&list))
    }

    /// Deposit to the W address, then book that deposit.
    pub fn deposit_book(&self, invoice_id: u64, amount: i128, from: &Address) -> R<()> {
        self.deposit(from, invoice_id, amount);
        self.book(std::vec![self.entry(invoice_id, amount, from)])
    }

    pub fn pay(&self, invoice_id: u64, from: &Address, amount: i128) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_pay(&invoice_id, from, &amount))
    }

    pub fn refund_surplus(&self, invoice_id: u64) -> R<()> {
        self.last.set(LastCall::RefundSurplus);
        flat(self.c.try_refund_surplus(&invoice_id))
    }

    pub fn withdraw(&self, invoice_id: u64) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_withdraw(&invoice_id))
    }

    pub fn refund_paid(&self, invoice_id: u64) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_refund_paid(&invoice_id))
    }

    pub fn void(&self, invoice_id: u64) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_void(&invoice_id))
    }

    pub fn expire(&self, invoice_id: u64) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_expire(&invoice_id))
    }

    pub fn return_stray(&self, token: &Address, amount: i128, to: &Address) -> R<()> {
        self.last.set(LastCall::Other);
        flat(self.c.try_return_stray(token, &amount, to))
    }

    pub fn inv(&self, invoice_id: u64) -> Invoice {
        self.c.invoice(&invoice_id)
    }

    pub fn bal(&self, who: &Address) -> i128 {
        self.token.balance(who)
    }

    pub fn contract_bal(&self) -> i128 {
        self.bal(&self.id)
    }

    pub fn total_held(&self) -> i128 {
        self.env
            .as_contract(&self.id, || storage::total_held(&self.env))
            .expect("total_held")
    }

    /// Puts a fresh invoice (due = DUE) into `state` and returns its id.
    /// PartiallyPaid, Voided and Expired hold 100 from `payer`.
    pub fn invoice_in(&self, state: State) -> u64 {
        let id = self.create(DUE);
        let partial = |fx: &Fx| fx.pay(id, &fx.payer, 100).expect("partial pay");
        match state {
            State::Open => {}
            State::PartiallyPaid => partial(self),
            State::Paid => self.pay(id, &self.payer, DUE).expect("pay"),
            State::Overpaid => self.pay(id, &self.payer, DUE + 20).expect("overpay"),
            State::Settled => {
                self.pay(id, &self.payer, DUE).expect("pay");
                self.withdraw(id).expect("withdraw");
            }
            State::Voided => {
                partial(self);
                self.void(id).expect("void");
            }
            State::Expired => {
                partial(self);
                self.advance_past_grace();
                self.expire(id).expect("expire");
            }
        }
        assert_eq!(self.inv(id).state, state);
        id
    }

    pub fn assert_invariants(&self) {
        let count = self.c.invoice_count();
        let mut prev = self.prev_paid.borrow_mut();
        prev.resize(count as usize, 0);
        let mut sum: i128 = 0;
        let mut events = BTreeSet::new();
        for id in 1..=count {
            let inv = self.inv(id);
            sum += inv.held;
            assert!(inv.held >= 0 && inv.held <= inv.paid, "invariant 5 on {id}");
            match inv.state {
                State::Open => assert!(inv.paid == 0 && inv.held == 0),
                State::PartiallyPaid => {
                    assert!(inv.paid > 0 && inv.paid < inv.due && inv.held == inv.paid)
                }
                State::Paid => assert!(inv.paid == inv.due && inv.held == inv.paid),
                State::Overpaid => assert!(inv.paid > inv.due && inv.held == inv.paid),
                State::Settled => assert!(inv.paid == inv.due && inv.held == 0),
                State::Voided | State::Expired => {
                    assert!(inv.paid < inv.due && (inv.held == inv.paid || inv.held == 0))
                }
            }
            let before = prev[(id - 1) as usize];
            if inv.paid < before {
                assert_eq!(
                    self.last.get(),
                    LastCall::RefundSurplus,
                    "invariant 3 on {id}"
                );
                assert_eq!(inv.paid, inv.due, "invariant 3 on {id}");
            }
            prev[(id - 1) as usize] = inv.paid;
            for b in self.c.bookings(&id).iter() {
                if b.source == Source::Book {
                    let key = (b.tx_hash.expect("hash").to_array(), b.event_index);
                    assert!(events.insert(key), "invariant 4");
                }
            }
        }
        assert_eq!(sum, self.total_held(), "invariant 1");
        assert!(self.total_held() <= self.contract_bal(), "invariant 2");
    }
}

#[derive(Debug, Eq, PartialEq)]
pub struct Snapshot {
    invoices: StdVec<Invoice>,
    bookings: StdVec<u32>,
    total_held: i128,
    balances: [i128; 4],
    last_booking: Option<(u32, u32)>,
}

impl Fx {
    pub fn snapshot(&self) -> Snapshot {
        let count = self.c.invoice_count();
        Snapshot {
            invoices: (1..=count).map(|id| self.inv(id)).collect(),
            bookings: (1..=count).map(|id| self.c.bookings(&id).len()).collect(),
            total_held: self.total_held(),
            balances: [
                self.contract_bal(),
                self.bal(&self.payer),
                self.bal(&self.other),
                self.bal(&self.merchant),
            ],
            last_booking: self.c.last_booking(),
        }
    }

    /// Asserts that `call` fails with `expected` and changes nothing.
    pub fn rejects<T: core::fmt::Debug>(&self, expected: Fail, call: impl FnOnce() -> R<T>) {
        let before = self.snapshot();
        assert_eq!(call().unwrap_err(), expected);
        assert_eq!(self.snapshot(), before);
        self.assert_invariants();
    }
}

pub fn max_batch() -> usize {
    MAX_BOOK_BATCH as usize
}
