import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { parseAddress } from "../lib/address";
import { transfer, type TokenMetadata } from "../lib/nft";
import { Dialog, DialogActions } from "./Dialog";
import { AddressField } from "./AddressField";
import { WalletAction } from "./WalletAction";

export function TransferDialog({ token, onClose, onTransferred }: {
  token: TokenMetadata;
  onClose: () => void;
  onTransferred: () => void;
}) {
  const { busy, send } = useTransaction<"transfer">();
  const [to, setTo] = useState("");
  const recipient = parseAddress(to);
  const name = token.name || token.tokenId;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!recipient) return;
    const sent = await send(
      "transfer",
      (signer) => transfer(signer, token.contract, token.tokenId, recipient),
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
        <AddressField label="Recipient" value={to} onChange={setTo} autoFocus />
        <DialogActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy !== null}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy !== null || !recipient}>
            <WalletAction busy={busy !== null}>Send</WalletAction>
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
