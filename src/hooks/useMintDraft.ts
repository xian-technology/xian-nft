import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { isSameAddress, shortAddress } from "../lib/format";
import { EMPTY_DRAFT, resolveDraft, type MintDetails, type MintDraft } from "../lib/mintDraft";
import { getContractMetadata, type ContractMetadata } from "../lib/nft";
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
  /** Collections to choose from: the visitor's own first, or all when they run none. */
  choices: ContractMetadata[];
  runsNone: boolean;
}

/** Only the operator can mint, so stop before the first wallet request if it would fail. */
async function assertOperator(contract: string, account: string): Promise<void> {
  const collection = await getContractMetadata(contract);
  if (!collection) throw new Error(`"${contract}" is not an XSC-0005 collection on this network.`);
  if (!isSameAddress(collection.operator, account)) {
    throw new Error(
      `Only ${shortAddress(collection.operator)}, who runs "${contract}", can mint into it.`
    );
  }
}

/** The shared half of both mint forms: details, defaults, checks and submission. */
export function useMintDraft() {
  const wallet = useWallet();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { collections, loading } = useCollections();
  const [draft, setDraft] = useState<MintDraft>({ ...EMPTY_DRAFT, contract: params.get("collection") });
  const { busy, run } = useTransaction<"mint">();
  const [stage, setStage] = useState("");

  const { account } = wallet;
  const own = collections.filter(({ operator }) => isSameAddress(operator, account));
  const choices = own.length > 0 ? own : collections;
  const details = resolveDraft(draft, { contract: choices[0]?.contract ?? "", account });

  /**
   * Checks the details, runs `send`, and opens the new token. Without a
   * wallet it connects first, so the creator can review before minting.
   */
  async function mint(send: (details: MintDetails, report: (stage: string) => void) => Promise<void>) {
    if (!account) {
      await wallet.connect();
      return;
    }
    const minted = await run("mint", async () => {
      const problem = tokenIdProblem(details.tokenId);
      if (problem) throw new Error(problem);
      setStage("Checking the collection");
      await assertOperator(details.contract, account);
      await send(details, setStage);
    }, { done: "Minted", detail: details.name, failed: "Could not mint" });
    if (minted) navigate(tokenPath(details.contract, details.tokenId), { state: { minted: true } });
  }

  const form: MintDraftState = {
    draft,
    update: (changes) => setDraft((current) => ({ ...current, ...changes })),
    details,
    account,
    choices,
    runsNone: !!account && !loading && own.length === 0
  };
  return { form, mint, stage: busy ? stage : null };
}
