/** What people type into address fields. */

import { normalizeXianRecipient } from "@xian-tech/client";

const ACCOUNT_OR_CONTRACT = /^(?:[0-9a-f]{64}|con_[a-z0-9_]+)$/;

/**
 * The account or contract that `text` names: "" when nothing was entered, null
 * when it names neither. The chain accepts any text as an owner, so a piece
 * sent to a mistyped address would be lost.
 */
export function parseAddress(text: string): string | null {
  const address = normalizeXianRecipient(text);
  return address === "" || ACCOUNT_OR_CONTRACT.test(address) ? address : null;
}
