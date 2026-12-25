import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCollections } from "../../hooks/useCollections";
import { useTransaction } from "../../hooks/useTransaction";
import { useWallet } from "../../hooks/useWallet";
import { addCustomCollection } from "../../lib/collections";
import { LINKS, XSC005_REFERENCE } from "../../lib/constants";
import { isSameAddress } from "../../lib/format";
import { isXSC005 } from "../../lib/nft";
import { collectionPath } from "../../lib/routes";
import { pieces } from "../CollectionCard";
import { Field } from "../Field";
import { WalletAction } from "../WalletAction";

export function RegisterCollection() {
  const navigate = useNavigate();
  const { busy, run } = useTransaction<"add">();
  const [value, setValue] = useState("");
  const contract = value.trim();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const added = await run("add", async () => {
      if (!(await isXSC005(contract))) {
        throw new Error(`"${contract}" does not follow the XSC-0005 standard, or does not exist on this network.`);
      }
      addCustomCollection(contract);
    }, { done: "Collection added", detail: contract, failed: "Could not add this collection" });
    if (added) navigate(collectionPath(contract));
  }

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="space-y-12">
        <form className="space-y-4" onSubmit={submit}>
          <h2 className="text-3xl">Add your collection</h2>
          <Field label="Contract name" hint="It is checked against the XSC-0005 standard first. This is free and needs no wallet.">
            <input className="control text-lg" value={value} onChange={(event) => setValue(event.target.value)} placeholder="con_my_collection" required />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={busy !== null || !contract}>
            <WalletAction busy={busy !== null}>Add collection</WalletAction>
          </button>
        </form>
        <OwnCollections />
      </div>
      <section className="border-t-2 border-base-content pt-5 lg:self-start">
        <h2 className="text-2xl">No collection yet?</h2>
        <ol className="mt-4 list-decimal space-y-4 pl-5 marker:font-bold">
          <li>Open the <a className="text-link" href={LINKS.ide} target="_blank" rel="noreferrer">Xian IDE</a> and connect your wallet.</li>
          <li>
            Deploy the reference contract <code>{XSC005_REFERENCE}</code> under your own name. Its source is in the{" "}
            <a className="text-link" href={LINKS.source} target="_blank" rel="noreferrer">repository</a>.
          </li>
          <li>Come back here and add it. You can mint into it right away.</li>
        </ol>
      </section>
    </div>
  );
}

function OwnCollections() {
  const { account } = useWallet();
  const { collections } = useCollections();
  const own = collections.filter(({ operator }) => isSameAddress(operator, account));
  if (own.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-2xl">Collections you run</h2>
      <ul className="divide-y divide-line border-y border-line">
        {own.map(({ contract, name, tokenCount }) => (
          <li key={contract} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <Link to={collectionPath(contract)} className="font-semibold hover:underline">{name}</Link>
              <p className="text-sm text-muted">{pieces(tokenCount)}</p>
            </div>
            <Link to={`/create?collection=${contract}`} className="btn btn-sm">Mint into it</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
