use super::fixture::{Fx, DUE_DATE};
use crate::GRACE_PERIOD_SECS;

/// xorshift64: a fixed seed gives the same walk on every run.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }

    fn below(&mut self, n: u64) -> u64 {
        self.next() % n
    }

    fn amount(&mut self) -> i128 {
        match self.below(6) {
            0 => 0,
            1 => -(self.below(50) as i128),
            _ => 1 + self.below(400) as i128,
        }
    }
}

#[test]
fn seeded_random_walk_keeps_invariants() {
    let fx = Fx::new();
    let mut rng = Rng(0x00D0_C4E7_2026_1214);
    let mut accepted = 0;
    for _ in 0..200 {
        let count = fx.c.invoice_count();
        let id = 1 + rng.below(count + 2);
        let who = if rng.below(5) == 0 {
            &fx.other
        } else {
            &fx.payer
        };
        let result = match rng.below(13) {
            0 | 1 => fx
                .try_create(1 + rng.below(500) as i128, fx.now() + 1 + rng.below(20_000))
                .map(|_| ()),
            2 | 3 => fx.pay(id, who, rng.amount()),
            4 | 5 => {
                let amount = rng.amount();
                if amount > 0 && rng.below(3) > 0 {
                    fx.deposit(who, id, amount);
                }
                let mut entry = fx.entry(id, amount, who);
                entry.paid_at = fx.now() + rng.below(20_000);
                fx.book(std::vec![entry])
            }
            6 => fx.refund_surplus(id),
            7 => fx.withdraw(id),
            8 => fx.void(id),
            9 => fx.expire(id),
            10 => fx.refund_paid(id),
            11 => fx.return_stray(&fx.token_id, rng.amount(), &fx.other),
            _ => {
                let step = rng.below(GRACE_PERIOD_SECS + DUE_DATE / 100);
                fx.advance_to(fx.now() + step);
                Ok(())
            }
        };
        if result.is_ok() {
            accepted += 1;
        }
        fx.assert_invariants();
    }
    assert!(
        accepted > 40,
        "walk should exercise accepted calls, got {accepted}"
    );
}
