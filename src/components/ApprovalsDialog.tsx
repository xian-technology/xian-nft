import { useCallback, useState } from "react";
import { useLoaded } from "../hooks/useLoaded";
import { errorMessage, useTransaction } from "../hooks/useTransaction";
import { useToasts } from "../hooks/useToasts";
import { shortAddress } from "../lib/format";
import {
  approve,
  getApproved,
  isApprovedForAll,
  revokeApproval,
  setApprovalForAll,
  type TokenMetadata
} from "../lib/nft";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { SnekLoader } from "./Snek";

/** Lets an owner name accounts that may move this token, or all of their tokens here. */
export function ApprovalsDialog({ token, onClose }: { token: TokenMetadata; onClose: () => void }) {
  const transactions = useTransaction<"token" | "collection">();
  return (
    <Dialog
      title="Who can move this piece"
      description="Give access only to accounts and contracts you trust. They can move your art without asking you."
      busy={transactions.busy !== null}
      onClose={onClose}
    >
      <div className="space-y-7">
        <TokenAccess token={token} {...transactions} />
        <CollectionAccess token={token} {...transactions} />
      </div>
    </Dialog>
  );
}

type AccessProps = { token: TokenMetadata } & ReturnType<typeof useTransaction<"token" | "collection">>;

function TokenAccess({ token, busy, run }: AccessProps) {
  const { contract, tokenId } = token;
  const [address, setAddress] = useState("");
  const loadApproved = useCallback(() => getApproved(contract, tokenId).catch(() => ""), [contract, tokenId]);
  const { data: approved, reload } = useLoaded(loadApproved);

  async function change(action: () => Promise<unknown>, done: string) {
    if (await run("token", action, { done, failed: "Could not change access" })) {
      setAddress("");
      reload();
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void change(() => approve(contract, tokenId, address.trim()), "Access given");
      }}
    >
      <Field label="This piece only" hint="One account at a time. A new one replaces the old one.">
        <input className="control" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Xian address" />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-sm" disabled={busy !== null || !address.trim()}>
          {busy === "token" && <SnekLoader />} Give access
        </button>
        {approved && (
          <>
            <span className="text-sm" title={approved}>{shortAddress(approved)} has access</span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy !== null}
              onClick={() => void change(() => revokeApproval(contract, tokenId), "Access removed")}
            >
              Remove
            </button>
          </>
        )}
      </div>
    </form>
  );
}

function CollectionAccess({ token, busy, run }: AccessProps) {
  const { push } = useToasts();
  const [address, setAddress] = useState("");
  /** Access of the entered address, or null until it was checked. */
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const account = address.trim();

  async function check(event: React.FormEvent) {
    event.preventDefault();
    try {
      setAllowed(await isApprovedForAll(token.contract, token.owner, account));
    } catch (error) {
      push({ kind: "error", title: "Could not check access", message: errorMessage(error) });
    }
  }

  async function change(value: boolean) {
    const changed = await run(
      "collection",
      () => setApprovalForAll(token.contract, account, value),
      { done: value ? "Access given" : "Access removed", failed: "Could not change access" }
    );
    if (changed) setAllowed(value);
  }

  return (
    <form className="space-y-3 border-t border-line pt-6" onSubmit={check}>
      <Field label="Everything you own in this collection" hint="Check an address first to see whether it has access.">
        <input
          className="control"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
            setAllowed(null);
          }}
          placeholder="Xian address"
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        {allowed === null ? (
          <button type="submit" className="btn btn-sm" disabled={busy !== null || !account}>Check access</button>
        ) : (
          <>
            <span className="text-sm">{allowed ? "Has access" : "No access"}</span>
            <button type="button" className="btn btn-sm" disabled={busy !== null} onClick={() => void change(!allowed)}>
              {busy === "collection" && <SnekLoader />} {allowed ? "Remove access" : "Give access"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
