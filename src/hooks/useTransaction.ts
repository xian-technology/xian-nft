import { useState } from "react";
import { useToasts } from "./useToasts";

/** The wallet's own words, and what they mean for the person at the screen. */
const WALLET_MESSAGES = new Map([
  ["user rejected the request", "You declined the request in your wallet."],
  ["wallet is locked", "Your wallet is locked. Open the wallet extension and unlock it, then try again."]
]);

export function explain(message: string): string {
  return WALLET_MESSAGES.get(message) ?? message;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? explain(error.message) : "Unknown error";
}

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
}

export function useTransaction<Name extends string>(): Transactions<Name> {
  const { push } = useToasts();
  const [busy, setBusy] = useState<Name | null>(null);

  async function run(name: Name, action: () => Promise<unknown>, messages: Messages) {
    setBusy(name);
    try {
      await action();
      push({ kind: "success", title: messages.done, message: messages.detail });
      return true;
    } catch (error) {
      push({ kind: "error", title: messages.failed, message: errorMessage(error) });
      return false;
    } finally {
      setBusy(null);
    }
  }

  return { busy, run };
}
