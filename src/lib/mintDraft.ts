/** The details every new token needs, however its artwork was made. */

import { normalizeXianRecipient } from "@xian-tech/client";
import { parseAddress } from "./address";
import { suggestTokenId, tokenIdProblem } from "./tokenId";

/** What the creator typed. `null` means undecided: the form suggests a value. */
export interface MintDraft {
  contract: string | null;
  name: string;
  tokenId: string | null;
  description: string;
  to: string;
  royaltyReceiver: string;
  royaltyBps: number;
}

export const EMPTY_DRAFT: MintDraft = {
  contract: null,
  name: "",
  tokenId: null,
  description: "",
  to: "",
  royaltyReceiver: "",
  royaltyBps: 500
};

export type MintDetails = Record<Exclude<keyof MintDraft, "royaltyBps">, string> & { royaltyBps: number };

/** The values that would be minted right now. */
export function resolveDraft(
  draft: MintDraft,
  defaults: { contract: string; account: string | null }
): MintDetails {
  const account = defaults.account ?? "";
  return {
    ...draft,
    contract: draft.contract?.trim() ?? defaults.contract,
    tokenId: draft.tokenId ?? suggestTokenId(draft.name),
    to: normalizeXianRecipient(draft.to) || account,
    royaltyReceiver: normalizeXianRecipient(draft.royaltyReceiver) || account
  };
}

/** Why these details cannot be minted, or null. An empty token ID only means there is no name yet. */
export function draftProblem(draft: MintDraft): string | null {
  if (parseAddress(draft.to) === null) return "The first owner is not a Xian address.";
  if (parseAddress(draft.royaltyReceiver) === null) return "The royalty receiver is not a Xian address.";
  const tokenId = draft.tokenId ?? suggestTokenId(draft.name);
  return tokenId ? tokenIdProblem(tokenId) : null;
}
