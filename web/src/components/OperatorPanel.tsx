import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { parseAddress } from "../lib/address";
import { changeMetadata, changeOperator, type ContractMetadata } from "../lib/nft";
import { AddressField } from "./AddressField";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { WalletAction } from "./WalletAction";

const FIELDS = [
  { key: "collection_name", value: "name", label: "Name" },
  { key: "collection_symbol", value: "symbol", label: "Symbol" },
  { key: "collection_description", value: "description", label: "Description" },
  { key: "collection_image", value: "image", label: "Image address" },
  { key: "collection_website", value: "website", label: "Website" }
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

/** Collection settings, for the wallet that runs the collection. */
export function OperatorPanel({ metadata, onClose, onChanged }: {
  metadata: ContractMetadata;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { busy, send } = useTransaction<FieldKey | "minting" | "operator">();
  const [edits, setEdits] = useState<Partial<Record<FieldKey, string>>>({});
  const [newOperator, setNewOperator] = useState("");
  const [confirming, setConfirming] = useState(false);
  const target = parseAddress(newOperator);

  async function save(key: FieldKey, label: string) {
    const saved = await send(
      key,
      (signer) => changeMetadata(signer, metadata.contract, key, edits[key]!),
      { done: `${label} saved`, failed: `Could not save the ${label.toLowerCase()}` }
    );
    if (saved) onChanged();
  }

  async function setOpenMinting(open: boolean) {
    const saved = await send(
      "minting",
      (signer) => changeMetadata(signer, metadata.contract, "open_minting", open),
      { done: open ? "Every artist can mint now" : "Only you can mint now", failed: "Could not change who can mint" }
    );
    if (saved) onChanged();
  }

  async function handOver() {
    if (!target) return;
    const changed = await send(
      "operator",
      (signer) => changeOperator(signer, metadata.contract, target),
      { done: "Collection handed over", failed: "Could not hand over the collection" }
    );
    if (!changed) return;
    onChanged();
    onClose();
  }

  if (confirming) {
    return (
      <ConfirmDialog
        title="Hand over this collection?"
        description={`${target} will run it from now on. You can no longer change it, and only the new operator can give it back.`}
        action="Hand over"
        busy={busy !== null}
        onConfirm={handOver}
        onClose={() => setConfirming(false)}
      />
    );
  }

  return (
    <Dialog
      title="Manage collection"
      description="Each change is saved on the chain by its own transaction."
      busy={busy !== null}
      onClose={onClose}
    >
      <div className="space-y-4">
        {FIELDS.map(({ key, value, label }) => {
          const text = edits[key] ?? metadata[value];
          return (
            <form
              key={key}
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void save(key, label);
              }}
            >
              <div className="min-w-0 flex-1">
                <Field label={label}>
                  <input className="control" value={text} onChange={(event) => setEdits({ ...edits, [key]: event.target.value })} />
                </Field>
              </div>
              <button type="submit" className="btn" disabled={busy !== null || text === metadata[value]}>
                <WalletAction busy={busy === key}>Save</WalletAction>
              </button>
            </form>
          );
        })}
      </div>
      <MintingAccess
        open={metadata.openMinting}
        disabled={busy !== null}
        saving={busy === "minting"}
        onChange={setOpenMinting}
      />
      <form
        className="mt-7 space-y-3 border-t border-line pt-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (target) setConfirming(true);
        }}
      >
        <AddressField label="Hand over to another account" value={newOperator} onChange={setNewOperator} />
        <button type="submit" className="btn" disabled={busy !== null || !target}>Hand over</button>
      </form>
    </Dialog>
  );
}

function MintingAccess({ open, disabled, saving, onChange }: {
  open: boolean;
  disabled: boolean;
  saving: boolean;
  onChange: (open: boolean) => void;
}) {
  const [title, text, action] = open
    ? ["Every artist can mint here", "New pieces name the artist as their creator. You cannot remove them.", "Close"]
    : ["Only you can mint here", "Open it to let other artists mint their own pieces into this collection.", "Open"];
  return (
    <div className="mt-7 flex items-center justify-between gap-4 border-t border-line pt-6">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
      <button type="button" className="btn" disabled={disabled} onClick={() => onChange(!open)}>
        <WalletAction busy={saving}>{action}</WalletAction>
      </button>
    </div>
  );
}
