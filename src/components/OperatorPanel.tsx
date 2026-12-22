import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { changeMetadata, changeOperator, type ContractMetadata } from "../lib/nft";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { SnekLoader } from "./Snek";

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
  const { busy, run } = useTransaction<FieldKey | "operator">();
  const [edits, setEdits] = useState<Partial<Record<FieldKey, string>>>({});
  const [newOperator, setNewOperator] = useState("");
  const [confirming, setConfirming] = useState(false);
  const target = newOperator.trim();

  async function save(key: FieldKey, label: string) {
    const saved = await run(
      key,
      () => changeMetadata(metadata.contract, key, edits[key]!),
      { done: `${label} saved`, failed: `Could not save the ${label.toLowerCase()}` }
    );
    if (saved) onChanged();
  }

  async function handOver() {
    const changed = await run(
      "operator",
      () => changeOperator(metadata.contract, target),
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
        description={`${target} will run it from now on. You can no longer mint into it or change it, and only the new operator can give it back.`}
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
                {busy === key ? <SnekLoader /> : "Save"}
              </button>
            </form>
          );
        })}
      </div>
      <form
        className="mt-7 flex items-end gap-2 border-t border-line pt-6"
        onSubmit={(event) => {
          event.preventDefault();
          setConfirming(true);
        }}
      >
        <div className="min-w-0 flex-1">
          <Field label="Hand over to another account">
            <input className="control" value={newOperator} onChange={(event) => setNewOperator(event.target.value)} placeholder="Xian address" />
          </Field>
        </div>
        <button type="submit" className="btn" disabled={busy !== null || !target}>Hand over</button>
      </form>
    </Dialog>
  );
}
