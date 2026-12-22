import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { transfer, type TokenMetadata } from "../lib/nft";
import { Dialog, DialogActions } from "./Dialog";
import { Field } from "./Field";
import { SnekLoader } from "./Snek";

export function TransferDialog({ token, onClose, onTransferred }: {
  token: TokenMetadata;
  onClose: () => void;
  onTransferred: () => void;
}) {
  const { busy, run } = useTransaction<"transfer">();
  const [to, setTo] = useState("");
  const recipient = to.trim();
  const name = token.name || token.tokenId;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const sent = await run(
      "transfer",
      () => transfer(token.contract, token.tokenId, recipient),
      { done: "Transferred", detail: `${name} now belongs to ${recipient}`, failed: "Transfer failed" }
    );
    if (!sent) return;
    onTransferred();
    onClose();
  }

  return (
    <Dialog
      title={`Send ${name}`}
      description="The new owner has it for good. Check the address before you send."
      busy={busy !== null}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <Field label="Recipient">
          <input
            className="control"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            placeholder="Xian address"
            autoComplete="off"
            required
            autoFocus
          />
        </Field>
        <DialogActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy !== null}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy !== null || !recipient}>
            {busy && <SnekLoader />} Send
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
