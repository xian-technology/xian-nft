import { useState } from "react";
import { useTransaction } from "../hooks/useTransaction";
import { parseAddress } from "../lib/address";
import { priceProblem, toDecimalString } from "../lib/decimal";
import { listForSale, type ListingInfo, type TokenMetadata } from "../lib/nft";
import { AddressField } from "./AddressField";
import { Dialog, DialogActions } from "./Dialog";
import { Field } from "./Field";
import { WalletAction } from "./WalletAction";

export function ListingDialog({ token, listing, onClose, onListed }: {
  token: TokenMetadata;
  /** The current listing. A new one replaces it in a single transaction. */
  listing: ListingInfo | null;
  onClose: () => void;
  onListed: () => void;
}) {
  const { busy, send } = useTransaction<"list">();
  const [price, setPrice] = useState(listing?.price ?? "");
  const [reservedFor, setReservedFor] = useState(listing?.reservedFor ?? "");
  const name = token.name || token.tokenId;
  const problem = priceProblem(price);
  const buyer = parseAddress(reservedFor);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const exactPrice = toDecimalString(price);
    const listed = await send(
      "list",
      (signer) => listForSale(signer, {
        contract: token.contract,
        tokenId: token.tokenId,
        price: exactPrice,
        reservedFor: buyer || undefined
      }),
      { done: listing ? "Price changed" : "Listed for sale", detail: `${name} for ${exactPrice} XIAN`, failed: "Could not list" }
    );
    if (!listed) return;
    onListed();
    onClose();
  }

  return (
    <Dialog
      title={listing ? `Change the price of ${name}` : `Sell ${name}`}
      description="It stays in your wallet until someone buys it. You can cancel at any time."
      busy={busy !== null}
      onClose={onClose}
    >
      <form className="space-y-5" onSubmit={submit}>
        <Field label="Price" hint={token.royaltyBps > 0 && `${token.royaltyBps / 100}% of the price goes to the royalty receiver, unless that is you.`}>
          <div className="relative">
            <input
              className="control pr-16 text-xl font-bold"
              inputMode="decimal"
              autoComplete="off"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="0"
              aria-invalid={price !== "" && problem !== null}
              required
              autoFocus
            />
            <span className="absolute top-1/2 right-4 -translate-y-1/2 text-sm font-semibold text-muted">XIAN</span>
          </div>
          {price !== "" && problem && <span className="block text-sm text-danger">{problem}</span>}
        </Field>
        <AddressField
          label="Only for one buyer"
          optional
          hint="If you enter an address, nobody else can buy the piece."
          value={reservedFor}
          onChange={setReservedFor}
        />
        <DialogActions>
          <button type="button" className="btn" onClick={onClose} disabled={busy !== null}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy !== null || problem !== null || buyer === null}>
            <WalletAction busy={busy !== null}>{listing ? "Change price" : "List for sale"}</WalletAction>
          </button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
