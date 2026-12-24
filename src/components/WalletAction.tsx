import type { ReactNode } from "react";
import { SnekLoader } from "./Snek";

/** The label of a button whose action the wallet approves. A wallet on a phone does not open by itself. */
export function WalletAction({ busy, children }: { busy: boolean; children: ReactNode }) {
  return busy ? <><SnekLoader /> Check your wallet</> : children;
}
