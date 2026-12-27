import { useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { useTransaction } from "../hooks/useTransaction";
import { useWallet } from "../hooks/useWallet";
import { offerChange } from "../lib/market";
import { approveAndBuy, getListingInfo, type BuyStep, type ListingInfo, type TokenMetadata } from "../lib/nft";
import { Dialog, DialogActions } from "./Dialog";
import { PixelBurst } from "./PixelBurst";
import { Price } from "./Price";
import { SnekLoader } from "./Snek";
import { WalletAction } from "./WalletAction";
import { TokenMedia } from "./TokenMedia";

const STEPS: { key: BuyStep; label: string; hint: string }[] = [
  { key: "approve", label: "Approve the payment", hint: "Lets the collection take exactly this price." },
  { key: "buy", label: "Buy the piece", hint: "Pays the seller and moves the piece to your wallet." }
];

export function BuyDialog({ token, listing, onClose, onChanged }: {
  token: TokenMetadata;
  listing: ListingInfo;
  onClose: () => void;
  onChanged: () => void;
}) {
  // Kept from the moment the dialog opened: the listing ends when the purchase goes through.
  const [offer, setOffer] = useState(listing);
  const { price } = offer;
  const { account } = useWallet();
  const { busy, send } = useTransaction<"buy">();
  const [step, setStep] = useState<BuyStep | "done" | null>(null);
  const name = token.name || token.tokenId;

  async function buy() {
    const { contract, tokenId } = token;
    let current: ListingInfo | null = offer;
    const bought = await send("buy", async (signer) => {
      // The seller can change the offer while this dialog is open.
      current = await getListingInfo(contract, tokenId);
      const change = offerChange(offer, current, account);
      if (change) throw new Error(change);
      // The exact chain decimal string goes through, never a JS number.
      await approveAndBuy(signer, { contract, tokenId, price }, setStep);
    }, { done: "Purchase complete", detail: name, failed: "Purchase failed" });
    setStep(bought ? "done" : null);
    onChanged();
    if (current) setOffer(current);
    else onClose();
  }

  if (step === "done") {
    return (
      <Dialog title="It's yours" description={`${name} is in your wallet now.`} onClose={onClose}>
        <div className="relative mx-auto size-56">
          <PixelBurst />
          <div className="notch pop size-full bg-base-200"><TokenMedia token={token} preview /></div>
        </div>
        <DialogActions>
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <Link to="/profile" className="btn btn-primary">See your art</Link>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Buy ${name}`} busy={busy !== null} onClose={onClose}>
      <div className="flex items-center gap-4 bg-base-200 p-4">
        <div className="notch size-20 shrink-0 bg-panel [--n:3px]"><TokenMedia token={token} preview /></div>
        <div className="min-w-0">
          <p className="text-sm text-muted">You pay</p>
          <Price amount={price} className="text-2xl" />
          <p className="text-sm wrap-anywhere text-muted">Collection {token.contract}</p>
        </div>
      </div>
      <p className="mt-5 mb-3 font-semibold">Your wallet asks you twice:</p>
      <ol className="space-y-4">
        {STEPS.map(({ key, label, hint }, index) => (
          <li key={key} className="flex gap-3">
            <StepMark number={index + 1} state={stepState(key, step)} />
            <div>
              <p className="font-semibold">{label}</p>
              <p className="text-sm text-muted">{hint}</p>
            </div>
          </li>
        ))}
      </ol>
      <DialogActions>
        <button type="button" className="btn" onClick={onClose} disabled={busy !== null}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={buy} disabled={busy !== null}>
          <WalletAction busy={busy !== null}>Buy now</WalletAction>
        </button>
      </DialogActions>
    </Dialog>
  );
}

type StepState = "waiting" | "active" | "done";

function stepState(key: BuyStep, current: BuyStep | null): StepState {
  if (key === current) return "active";
  return key === "approve" && current === "buy" ? "done" : "waiting";
}

function StepMark({ number, state }: { number: number; state: StepState }) {
  if (state === "active") return <SnekLoader className="size-8 shrink-0" />;
  if (state === "done") {
    return (
      <span className="notch pop grid size-8 shrink-0 place-items-center bg-accent text-accent-content [--n:3px]">
        <Check size={18} />
      </span>
    );
  }
  return (
    <span className="notch grid size-8 shrink-0 place-items-center bg-base-200 text-sm font-bold [--n:3px]">{number}</span>
  );
}
