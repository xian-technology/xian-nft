import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { MAX_PROOF_LENGTH } from "../lib/constants";
import { proveOwnership, type TokenMetadata } from "../lib/nft";
import { Dialog, DialogActions } from "./Dialog";
import { Field } from "./Field";
import { WalletAction } from "./WalletAction";

/** Lets an owner attach a public proof string to their token (`prove_ownership`). */
export function ProofDialog({ token, onClose, onSaved }: {
  token: TokenMetadata;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { busy, send } = useTransaction<"prove">();
  const [proof, setProof] = useState(token.proof);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const saved = await send(
      "prove",
      (signer) => proveOwnership(signer, token.contract, token.tokenId, proof.trim()),
      { done: "Proof saved", failed: "Could not save the proof" }
    );
    if (!saved) return;
    onSaved();
    onClose();
  }

  return (
    <Dialog
      title="Ownership proof"
      description="Attach a short public text to this piece, such as a signed message that links it to you."
      busy={busy !== null}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <Field label="Proof" hint={`${proof.length} of ${MAX_PROOF_LENGTH} characters. Everyone can read it.`}>
          <textarea
            className="control"
            rows={5}
            value={proof}
            onChange={(event) => setProof(event.target.value)}
            maxLength={MAX_PROOF_LENGTH}
            autoFocus
          />
        </Field>
        <DialogActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy !== null}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            <WalletAction busy={busy !== null}>Save proof</WalletAction>
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
