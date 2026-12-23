import { useState } from "react";
import { useToasts } from "../hooks/useToasts";
import { useTransaction } from "../hooks/useTransaction";
import { useWallet } from "../hooks/useWallet";
import { compareDecimal, formatPrice } from "../lib/decimal";
import { currencyLabel, shortAddress } from "../lib/format";
import { isBuyableBy, saleRole, type SaleRole } from "../lib/market";
import { cancelListing, getCurrencyBalance, type ListingInfo, type TokenMetadata } from "../lib/nft";
import { AddressLink } from "./AddressLink";
import { BuyDialog } from "./BuyDialog";
import { ListingDialog } from "./ListingDialog";
import { Price } from "./Price";
import { SnekLoader } from "./Snek";

interface SalePanelProps {
  token: TokenMetadata;
  listing: ListingInfo | null;
  /** The visitor just minted this piece here. */
  minted: boolean;
  onChanged: () => void;
}

/** The one thing this visitor most likely wants to do with the piece. */
export function SalePanel({ token, listing, minted, onChanged }: SalePanelProps) {
  const { account } = useWallet();
  // The open purchase outlives the listing, so it can end with a confirmation.
  const [buying, setBuying] = useState<ListingInfo | null>(null);
  const role = saleRole(token.owner, listing, account);

  return (
    <section aria-label="Sale" className="notch bg-base-200 p-5 md:p-6">
      {listing ? (
        <Listed role={role} token={token} listing={listing} onBuy={() => setBuying(listing)} onChanged={onChanged} />
      ) : role === "holding" ? (
        <Holding token={token} minted={minted} onChanged={onChanged} />
      ) : (
        <>
          <p className="text-xl font-bold">Not for sale</p>
          <p className="mt-1 text-muted">Only the owner can put this piece on the market.</p>
        </>
      )}
      {buying && <BuyDialog token={token} listing={buying} onClose={() => setBuying(null)} onChanged={onChanged} />}
    </section>
  );
}

function Holding({ token, minted, onChanged }: Omit<SalePanelProps, "listing">) {
  const [selling, setSelling] = useState(false);
  return (
    <>
      <p className="text-xl font-bold">{minted ? "Minted. It's on the chain." : "You own this piece"}</p>
      <p className="mt-1 mb-5 text-muted">Set a price to offer it on the market. You keep it until it sells.</p>
      <button type="button" className="btn btn-primary w-full" onClick={() => setSelling(true)}>
        List for sale
      </button>
      {selling && <ListingDialog token={token} listing={null} onClose={() => setSelling(false)} onListed={onChanged} />}
    </>
  );
}

function Listed({ role, token, listing, onBuy, onChanged }: {
  role: SaleRole;
  token: TokenMetadata;
  listing: ListingInfo;
  onBuy: () => void;
  onChanged: () => void;
}) {
  return (
    <>
      <p className="text-sm text-muted">{role === "selling" ? "You ask for" : "Price"}</p>
      <Price amount={listing.price} currency={listing.currencyContract} className="block text-3xl leading-tight" />
      {listing.reservedFor && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm">
          Reserved for <AddressLink address={listing.reservedFor} />
        </p>
      )}
      <div className="mt-5">
        {role === "selling" && <Selling token={token} listing={listing} onChanged={onChanged} />}
        {role === "reserved" && (
          <p className="text-muted">Only that account can buy it. If it is yours, connect its wallet.</p>
        )}
        {role === "buyable" && <BuyButton listing={listing} onBuy={onBuy} />}
      </div>
    </>
  );
}

function Selling({ token, listing, onChanged }: { token: TokenMetadata; listing: ListingInfo; onChanged: () => void }) {
  const { busy, run } = useTransaction<"cancel">();
  const [changing, setChanging] = useState(false);

  async function cancel() {
    const messages = { done: "Listing cancelled", failed: "Could not cancel the listing" };
    if (await run("cancel", () => cancelListing(token.contract, token.tokenId), messages)) onChanged();
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <button type="button" className="btn btn-primary" onClick={() => setChanging(true)} disabled={busy !== null}>
        Change price
      </button>
      <button type="button" className="btn bg-panel" onClick={cancel} disabled={busy !== null}>
        {busy && <SnekLoader />} Cancel listing
      </button>
      {changing && (
        <ListingDialog token={token} listing={listing} onClose={() => setChanging(false)} onListed={onChanged} />
      )}
    </div>
  );
}

function BuyButton({ listing, onBuy }: { listing: ListingInfo; onBuy: () => void }) {
  const wallet = useWallet();
  const { push } = useToasts();
  const [checking, setChecking] = useState(false);

  /**
   * Buying costs fees for two transactions, so catch the cases that are bound
   * to fail first. The contract still has the last word.
   */
  async function start() {
    const buyer = wallet.account ?? (await wallet.connect());
    if (!buyer) return;
    if (!isBuyableBy(listing, buyer)) {
      push({ kind: "error", title: "Reserved listing", message: `Only ${shortAddress(listing.reservedFor)} can buy it.` });
      return;
    }
    setChecking(true);
    // When the balance cannot be read, let the contract decide.
    const balance = await getCurrencyBalance(listing.currencyContract, buyer).catch(() => null);
    setChecking(false);
    if (balance !== null && compareDecimal(balance, listing.price) < 0) {
      const currency = currencyLabel(listing.currencyContract);
      push({
        kind: "error",
        title: `Not enough ${currency}`,
        message: `The price is ${formatPrice(listing.price)} ${currency}. You have ${formatPrice(balance)}.`
      });
      return;
    }
    onBuy();
  }

  const waiting = checking || wallet.connecting;
  return (
    <button type="button" className="btn btn-primary min-h-13 w-full text-lg" onClick={start} disabled={waiting}>
      {waiting && <SnekLoader />} {wallet.account ? "Buy now" : "Connect wallet to buy"}
    </button>
  );
}
