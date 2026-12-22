/** The details every new token needs, however its artwork was made. */

import { suggestTokenId } from "./tokenId";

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
    to: draft.to.trim() || account,
    royaltyReceiver: draft.royaltyReceiver.trim() || account
  };
}
