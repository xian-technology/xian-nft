import { failureNotice, walletFailure } from "@xian-tech/web-kit";
import { useState } from "react";

import { signerFor, type Signer } from "../lib/nft";
import { useToasts } from "./useToasts";
import { useWallet } from "./useWallet";

/** What went wrong, with the wallet's own words translated. */
export const errorMessage = (error: unknown): string => walletFailure(error).message;

interface Messages {
  done: string;
  detail?: string;
  failed: string;
}

export interface Transactions<Name extends string> {
  /** The action waiting for the wallet or the chain, if any. */
  busy: Name | null;
  /** Runs one action and reports how it ended. Resolves to true when it worked. */
  run: (name: Name, action: () => Promise<unknown>, messages: Messages) => Promise<boolean>;
  /** The same for an action that the wallet signs, all of it with the account that is connected now. */
  send: (name: Name, action: (signer: Signer) => Promise<unknown>, messages: Messages) => Promise<boolean>;
}

export function useTransaction<Name extends string>(): Transactions<Name> {
  const { push } = useToasts();
  const { account } = useWallet();
  const [busy, setBusy] = useState<Name | null>(null);

  async function run(name: Name, action: () => Promise<unknown>, messages: Messages) {
    setBusy(name);
    try {
      await action();
      push({ kind: "success", title: messages.done, message: messages.detail });
      return true;
    } catch (error) {
      push(failureNotice(error, messages.failed));
      return false;
    } finally {
      setBusy(null);
    }
  }

  const send: Transactions<Name>["send"] = (name, action, messages) =>
    run(name, async () => action(await signerFor(account)), messages);

  return { busy, run, send };
}
