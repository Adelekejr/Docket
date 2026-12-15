"use client";

import { Keypair } from "@stellar/stellar-sdk";
import { useCallback, useEffect, useReducer, useState } from "react";
import { TESTNET } from "@docket/client/config";
import type { DocketContract } from "@docket/client/contract";
import { PAY_INITIAL, payReducer } from "@docket/client/flows/pay";
import { WALLET_INITIAL, walletReducer } from "@docket/client/flows/wallet";
import { fund } from "@docket/client/friendbot";
import { UserDeclined } from "@docket/client/keeper/runner";
import { keypairSigner, type Signer } from "@docket/client/tx";
import { plainError } from "@/lib/errors";
import { connectWallet, detectWallet, freighterSigner } from "@/lib/freighter";

/** The tab's Testnet payer, so a short payment can be finished by the same wallet. Session only. */
const PAYER_KEY = "docket:payer:testnet";

function storedPayer(): Signer | null {
  const secret = sessionStorage.getItem(PAYER_KEY);
  return secret ? keypairSigner(Keypair.fromSecret(secret)) : null;
}

/** Wallet connection, the tab's Testnet payer and the pay flow, for one invoice. */
export function usePayer(contract: DocketContract, invoiceId: bigint, onPaid: () => void) {
  const [wallet, walletDispatch] = useReducer(walletReducer, WALLET_INITIAL);
  const [flow, dispatch] = useReducer(payReducer, PAY_INITIAL);
  const [testnetPayer, setTestnetPayer] = useState<string | null>(null);

  useEffect(() => {
    setTestnetPayer(storedPayer()?.publicKey ?? null);
    void detectWallet().then(walletDispatch);
  }, []);

  const connect = useCallback(async () => walletDispatch(await connectWallet()), []);

  const submit = useCallback(
    async (signer: Signer, amount: bigint) => {
      try {
        const sent = await contract.pay(signer, invoiceId, amount);
        dispatch({ type: "CONFIRMED", hash: sent.hash, ledger: sent.ledger });
        onPaid();
      } catch (failure) {
        dispatch(failure instanceof UserDeclined ? { type: "DECLINED" } : { type: "FAILED", error: plainError(failure) });
      }
    },
    [contract, invoiceId, onPaid],
  );

  const payWithTestnet = useCallback(
    async (amount: bigint) => {
      dispatch({ type: "PAY_WITH_TESTNET", amount });
      let signer = storedPayer();
      try {
        if (!signer) {
          const keypair = Keypair.random();
          await fund(TESTNET, keypair.publicKey());
          sessionStorage.setItem(PAYER_KEY, keypair.secret());
          signer = keypairSigner(keypair);
          setTestnetPayer(signer.publicKey);
        }
      } catch (failure) {
        dispatch({ type: "FAILED", error: plainError(failure) });
        return;
      }
      dispatch({ type: "FUNDED" });
      const signing = signer;
      const announced: Signer = {
        publicKey: signing.publicKey,
        async signTransaction(txXdr, passphrase) {
          const signed = await signing.signTransaction(txXdr, passphrase);
          dispatch({ type: "SIGNED" });
          return signed;
        },
      };
      await submit(announced, amount);
    },
    [submit],
  );

  const payWithFreighter = useCallback(
    async (amount: bigint) => {
      if (!wallet.address) return;
      dispatch({ type: "PAY_WITH_FREIGHTER", amount });
      const signer = freighterSigner(wallet.address, (event) => {
        walletDispatch(event);
        if (event.type === "SIGNED") dispatch({ type: "SIGNED" });
      });
      await submit(signer, amount);
      walletDispatch(await detectWallet());
    },
    [wallet.address, submit],
  );

  return {
    wallet,
    flow,
    testnetPayer,
    connect,
    payWithTestnet,
    payWithFreighter,
    retry: () => dispatch({ type: "RETRY" }),
    reset: () => dispatch({ type: "RESET" }),
  };
}
