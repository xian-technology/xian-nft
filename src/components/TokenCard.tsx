import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useWallet } from "../hooks/useWallet";
import { isBuyableBy } from "../lib/market";
import { tokenPath } from "../lib/routes";
import type { ScopedToken } from "../lib/tokens";
import { Price } from "./Price";
import { TiltFrame } from "./TiltFrame";
import { TokenMedia } from "./TokenMedia";

export function TokenCard({ item, index = 0, showCollection = true }: {
  item: ScopedToken;
  /** Position in the grid; later cards enter slightly later. */
  index?: number;
  showCollection?: boolean;
}) {
  const { account } = useWallet();
  const { metadata, listing } = item.token;
  const reserved = listing && !isBuyableBy(listing, account);

  return (
    <Link
      to={tokenPath(item.collection.contract, metadata.tokenId)}
      className="group rise block min-w-0"
      style={{ "--i": index } as CSSProperties}
    >
      <TiltFrame>
        <TokenMedia token={metadata} preview />
        {reserved && <span className="tag tag-sale absolute top-3 left-3">Reserved</span>}
      </TiltFrame>
      <div className="mt-3 space-y-0.5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-base leading-snug group-hover:underline">
            {metadata.name || metadata.tokenId}
          </h3>
          {metadata.likes > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-sm text-muted" title={`${metadata.likes} likes`}>
              <Heart size={13} /> {metadata.likes}
            </span>
          )}
        </div>
        {showCollection && <p className="truncate text-sm text-muted">{item.collection.name}</p>}
        <p className="pt-0.5 text-[0.9375rem]">
          {listing ? (
            <Price amount={listing.price} currency={listing.currencyContract} />
          ) : (
            <span className="text-sm text-muted">Not for sale</span>
          )}
        </p>
      </div>
    </Link>
  );
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10";

export function TokenGrid({ items, showCollection }: { items: ScopedToken[]; showCollection?: boolean }) {
  return (
    <div className={GRID}>
      {items.map((item, index) => (
        <TokenCard
          key={`${item.collection.contract}:${item.token.metadata.tokenId}`}
          item={item}
          index={index}
          showCollection={showCollection}
        />
      ))}
    </div>
  );
}

export function TokenGridPlaceholder({ count = 8 }: { count?: number }) {
  return (
    <div className={GRID} role="status" aria-label="Loading art">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="placeholder notch aspect-square" />
          <div className="placeholder mt-3 h-4 w-2/3" />
          <div className="placeholder mt-2 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}
