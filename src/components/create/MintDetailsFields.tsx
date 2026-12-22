import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { MintDraftState } from "../../hooks/useMintDraft";
import { MAX_TOKEN_ID_LENGTH, ROYALTY_BPS_MAX } from "../../lib/constants";
import { tokenIdProblem } from "../../lib/tokenId";
import { Field } from "../Field";
import { Notice } from "../Notice";
import { SnekLoader } from "../Snek";

/** Name, collection and royalty first; everything with a good default stays folded. */
export function MintDetailsFields({ form, stage, advanced, blocked }: {
  form: MintDraftState;
  /** What the running mint is doing, or null when idle. */
  stage: string | null;
  /** Rarely needed fields of one form. */
  advanced: ReactNode;
  /** Why this artwork cannot be minted yet. */
  blocked: string | null;
}) {
  const { draft, update, details, account, choices, runsNone } = form;
  const idProblem = details.tokenId && tokenIdProblem(details.tokenId);

  return (
    <div className="space-y-6">
      {runsNone && (
        <Notice action={<Link to="/create?mode=register" className="btn btn-sm bg-panel">Add your collection</Link>}>
          You don't run a collection we know of. Only the account that runs a collection can mint into it.
        </Notice>
      )}
      <Field label="Name">
        <input
          className="control text-lg font-semibold"
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          placeholder="Give it a name"
          maxLength={128}
          required
        />
      </Field>
      <Field label="Description" optional>
        <textarea
          className="control"
          rows={3}
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
          maxLength={512}
        />
      </Field>
      <CollectionField choices={choices} value={details.contract} onChange={(contract) => update({ contract })} />
      <Field
        label={<span>Royalty: <span className="tabular-nums">{draft.royaltyBps / 100}%</span></span>}
        hint="The share of each later sale that goes to you. It can't be changed after minting."
      >
        <input
          type="range"
          className="slider"
          min={0}
          max={ROYALTY_BPS_MAX}
          step={50}
          value={draft.royaltyBps}
          onChange={(event) => update({ royaltyBps: Number(event.target.value) })}
        />
      </Field>

      <details className="group border-y border-line">
        <summary className="flex min-h-14 list-none items-center justify-between font-semibold">
          More options
          <span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
        </summary>
        <div className="space-y-5 pb-6">
          <Field label="Token ID" hint={'Its permanent ID in the collection. No ":" or ".".'}>
            <input
              className="control"
              value={details.tokenId}
              onChange={(event) => update({ tokenId: event.target.value })}
              maxLength={MAX_TOKEN_ID_LENGTH}
            />
          </Field>
          <Field label="First owner" hint="Leave empty to receive it yourself.">
            <input
              className="control"
              value={draft.to}
              onChange={(event) => update({ to: event.target.value })}
              placeholder={account ?? "Your address"}
            />
          </Field>
          <Field label="Who receives the royalty" hint="Leave empty to receive it yourself.">
            <input
              className="control"
              value={draft.royaltyReceiver}
              onChange={(event) => update({ royaltyReceiver: event.target.value })}
              placeholder={account ?? "Your address"}
            />
          </Field>
          {advanced}
        </div>
      </details>

      <div className="space-y-3">
        <button
          type="submit"
          className="btn btn-primary min-h-13 w-full text-lg"
          disabled={stage !== null || blocked !== null || !!idProblem}
        >
          {stage !== null && <SnekLoader />}
          {stage ?? (account ? "Mint" : "Connect wallet to mint")}
        </button>
        <p className="text-center text-sm text-muted" role="status">
          {blocked || idProblem || (details.tokenId ? `Will be minted as "${details.tokenId}"` : "Add a name to continue")}
        </p>
      </div>
    </div>
  );
}

function CollectionField({ choices, value, onChange }: {
  choices: MintDraftState["choices"];
  value: string;
  onChange: (contract: string) => void;
}) {
  const listed = choices.some(({ contract }) => contract === value);
  if (choices.length === 0) {
    return (
      <Field label="Collection" hint="The contract name of a collection you run.">
        <input className="control" value={value} onChange={(event) => onChange(event.target.value)} placeholder="con_my_collection" required />
      </Field>
    );
  }
  return (
    <Field label="Collection">
      <select className="control" value={value} onChange={(event) => onChange(event.target.value)} required>
        {!listed && <option value={value}>{value}</option>}
        {choices.map(({ contract, name }) => <option key={contract} value={contract}>{name}</option>)}
      </select>
    </Field>
  );
}
