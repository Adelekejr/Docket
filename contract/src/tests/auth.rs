use soroban_sdk::testutils::{MockAuth, MockAuthInvoke};
use soroban_sdk::{Address, IntoVal, String, Val, Vec};

use super::fixture::{flat, Fail, Fx, DUE, DUE_DATE, R};
use crate::State;

/// Lets exactly one address sign exactly one call to the contract.
fn sign_only(fx: &Fx, who: &Address, fn_name: &str, args: Vec<Val>) {
    fx.env.mock_auths(&[MockAuth {
        address: who,
        invoke: &MockAuthInvoke {
            contract: &fx.id,
            fn_name,
            args,
            sub_invokes: &[],
        },
    }]);
}

/// Runs `call` with no signature, then signed by `stranger` only, then signed
/// by `rightful`. Only the last may succeed.
fn only_rightful_signer(
    fx: &Fx,
    rightful: &Address,
    fn_name: &str,
    args: Vec<Val>,
    call: impl Fn() -> R<()>,
) {
    fx.env.set_auths(&[]);
    fx.rejects(Fail::Host, &call);
    sign_only(fx, &fx.other, fn_name, args.clone());
    fx.rejects(Fail::Host, &call);
    sign_only(fx, rightful, fn_name, args);
    assert_eq!(call(), Ok(()), "{fn_name} with the right signer");
}

#[test]
fn create_invoice_needs_merchant() {
    let fx = Fx::new();
    let client = String::from_str(&fx.env, "Tavi Rentals");
    let note = String::from_str(&fx.env, "Studio hire");
    let args = (client.clone(), note.clone(), DUE, DUE_DATE).into_val(&fx.env);
    only_rightful_signer(&fx, &fx.merchant, "create_invoice", args, || {
        flat(fx.c.try_create_invoice(&client, &note, &DUE, &DUE_DATE)).map(|_| ())
    });
}

#[test]
fn book_needs_merchant() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.deposit(&fx.payer, id, 100);
    let entry = fx.entry(id, 100, &fx.payer);
    let list = Vec::from_array(&fx.env, [entry]);
    let args = (list.clone(),).into_val(&fx.env);
    only_rightful_signer(&fx, &fx.merchant, "book", args, || {
        flat(fx.c.try_book(&list))
    });
}

#[test]
fn void_needs_merchant() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    let args = (id,).into_val(&fx.env);
    only_rightful_signer(&fx, &fx.merchant, "void", args, || fx.void(id));
}

#[test]
fn return_stray_needs_merchant() {
    let fx = Fx::new();
    fx.deposit(&fx.payer, 42, 10);
    fx.env.set_auths(&[]);
    let token = fx.token_id.clone();
    let to = fx.payer.clone();
    let args = (token.clone(), 10i128, to.clone()).into_val(&fx.env);
    only_rightful_signer(&fx, &fx.merchant, "return_stray", args, || {
        fx.return_stray(&token, 10, &to)
    });
}

#[test]
fn pay_needs_payer() {
    let fx = Fx::new();
    let id = fx.create(DUE);
    fx.env.set_auths(&[]);
    let call = || fx.pay(id, &fx.payer, 100);
    fx.rejects(Fail::Host, call);
    let args: Vec<Val> = (id, fx.payer.clone(), 100i128).into_val(&fx.env);
    sign_only(&fx, &fx.other, "pay", args.clone());
    fx.rejects(Fail::Host, call);
    let transfer_args = (fx.payer.clone(), fx.id.clone(), 100i128).into_val(&fx.env);
    fx.env.mock_auths(&[MockAuth {
        address: &fx.payer,
        invoke: &MockAuthInvoke {
            contract: &fx.id,
            fn_name: "pay",
            args,
            sub_invokes: &[MockAuthInvoke {
                contract: &fx.token_id,
                fn_name: "transfer",
                args: transfer_args,
                sub_invokes: &[],
            }],
        },
    }]);
    assert_eq!(call(), Ok(()));
    assert_eq!(fx.inv(id).state, State::PartiallyPaid);
    fx.assert_invariants();
}
