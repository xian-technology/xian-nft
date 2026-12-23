/** The details every new token needs, however its artwork was made. */

import { normalizeXianRecipient } from "@xian-tech/client";
import { parseAddress } from "./address";
import { MAX_ATTRIBUTES_LENGTH } from "./constants";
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
  /** Name and value of each row, also of rows that are not filled in yet. */
  attributes: [name: string, value: string][];
}

export const EMPTY_DRAFT: MintDraft = {
  contract: null,
  name: "",
  tokenId: null,
  description: "",
  to: "",
  royaltyReceiver: "",
  royaltyBps: 500,
  attributes: []
};

export type MintDetails = Record<Exclude<keyof MintDraft, "royaltyBps" | "attributes">, string> & {
  royaltyBps: number;
  attributes: Record<string, string>;
};

/** The rows someone has started to fill in. */
function usedAttributes({ attributes }: MintDraft): [name: string, value: string][] {
  return attributes
    .map(([name, value]): [string, string] => [name.trim(), value.trim()])
    .filter(([name, value]) => name || value);
}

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
    royaltyReceiver: normalizeXianRecipient(draft.royaltyReceiver) || account,
    attributes: Object.fromEntries(usedAttributes(draft))
  };
}

function attributesProblem(attributes: [name: string, value: string][]): string | null {
  const names = new Set<string>();
  for (const [name, value] of attributes) {
    if (!name) return `Name the attribute with the value "${value}", or remove it.`;
    if (!value) return `Give the attribute "${name}" a value, or remove it.`;
    if (names.has(name)) return `There are two attributes called "${name}".`;
    names.add(name);
  }
  if (attributes.flat().join("").length > MAX_ATTRIBUTES_LENGTH) {
    return "The attributes are too long. Together they can have at most 2,000 characters.";
  }
  return null;
}

/** Why these details cannot be minted, or null. An empty token ID only means there is no name yet. */
export function draftProblem(draft: MintDraft): string | null {
  if (parseAddress(draft.to) === null) return "The first owner is not a Xian address.";
  if (parseAddress(draft.royaltyReceiver) === null) return "The royalty receiver is not a Xian address.";
  const tokenId = draft.tokenId ?? suggestTokenId(draft.name);
  return (tokenId ? tokenIdProblem(tokenId) : null) ?? attributesProblem(usedAttributes(draft));
}
