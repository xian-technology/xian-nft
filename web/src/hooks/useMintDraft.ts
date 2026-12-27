import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { isSameAddress, shortAddress } from "../lib/format";
import { EMPTY_DRAFT, resolveDraft, type MintDetails, type MintDraft } from "../lib/mintDraft";
import { getContractMetadata, type ContractMetadata, type Signer } from "../lib/nft";
import { tokenPath } from "../lib/routes";
import { tokenIdProblem } from "../lib/tokenId";
import { useCollections } from "./useCollections";
import { useTransaction } from "./useTransaction";
import { useWallet } from "./useWallet";

export interface MintDraftState {
  draft: MintDraft;
  update: (changes: Partial<MintDraft>) => void;
  details: MintDetails;
  account: string | null;
  /** Collections the visitor can mint into, or all when there is none. */
  choices: ContractMetadata[];
  hasNone: boolean;
  /** Why the chosen collection turns this account away, or null. */
  refusal: string | null;
}

function mintRefusal({ contract, operator, openMinting }: ContractMetadata, account: string | null): string | null {
  if (openMinting || isSameAddress(operator, account)) return null;
  return `Only ${shortAddress(operator)}, who runs "${contract}", can mint into it.`;
}

/** Stops before the first wallet request if the collection would refuse the mint. */
async function assertCanMint(contract: string, account: string): Promise<void> {
  const collection = await getContractMetadata(contract);
  if (!collection) throw new Error(`"${contract}" is not an XSC-0005 collection on this network.`);
  const refusal = mintRefusal(collection, account);
  if (refusal) throw new Error(refusal);
}

/** The shared half of both mint forms: details, defaults, checks and submission. */
export function useMintDraft() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { collections, loading } = useCollections();
  const [draft, setDraft] = useState<MintDraft>({ ...EMPTY_DRAFT, contract: params.get("collection") });
  const { busy, send } = useTransaction<"mint">();
  const [stage, setStage] = useState("");

  const { account } = wallet;
  const mintable = collections.filter((collection) => !mintRefusal(collection, account));
  // Without a wallet we don't know yet which collections are theirs.
  const choices = account && mintable.length > 0 ? mintable : collections;
  const details = resolveDraft(draft, { contract: choices[0]?.contract ?? "", account });
  const chosen = collections.find(({ contract }) => contract === details.contract);

  /**
   * Checks the details, runs `submit`, and opens the new token. Without a
   * wallet it connects first, so the creator can review before minting.
   */
  async function mint(submit: (signer: Signer, details: MintDetails, report: (stage: string) => void) => Promise<void>) {
    if (!account) {
      await wallet.connect();
      return;
    }
    const minted = await send("mint", async (signer) => {
      const problem = tokenIdProblem(details.tokenId);
      if (problem) throw new Error(problem);
      setStage("Checking the collection");
      await assertCanMint(details.contract, account);
      await submit(signer, details, setStage);
    }, { done: "Minted", detail: details.name, failed: "Could not mint" });
    if (minted) navigate(tokenPath(details.contract, details.tokenId), { state: { minted: true } });
  }

  const form: MintDraftState = {
    draft,
    update: (changes) => setDraft((current) => ({ ...current, ...changes })),
    details,
    account,
    choices,
    hasNone: !!account && !loading && mintable.length === 0,
    refusal: account && chosen ? mintRefusal(chosen, account) : null
  };
  return { form, mint, stage: busy ? stage : null };
}
