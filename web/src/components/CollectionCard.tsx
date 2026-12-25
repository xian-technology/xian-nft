import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import type { ContractMetadata } from "../lib/nft";
import { collectionPath } from "../lib/routes";
import { CollectionImage } from "./CollectionImage";

const GRID = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3";

export function CollectionGrid({ collections }: { collections: ContractMetadata[] }) {
  return (
    <div className={GRID}>
      {collections.map((collection, index) => (
        <CollectionCard key={collection.contract} collection={collection} index={index} />
      ))}
    </div>
  );
}

function CollectionCard({ collection, index }: { collection: ContractMetadata; index: number }) {
  return (
    <Link
      to={collectionPath(collection.contract)}
      className="group rise block min-w-0"
      style={{ "--i": index } as CSSProperties}
    >
      <div className="notch aspect-[16/10] overflow-hidden bg-base-200">
        <div className="size-full transition-transform duration-500 ease-snap group-hover:scale-104">
          <CollectionImage collection={collection} />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-4">
        <h3 className="truncate text-lg group-hover:underline">{collection.name}</h3>
        <span className="shrink-0 text-sm text-muted">{pieces(collection.tokenCount)}</span>
      </div>
      {collection.description && (
        <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{collection.description}</p>
      )}
    </Link>
  );
}

export function pieces(count: number): string {
  return count === 1 ? "1 piece" : `${count} pieces`;
}

export function CollectionGridPlaceholder() {
  return (
    <div className={GRID} role="status" aria-label="Loading collections">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i}>
          <div className="placeholder notch aspect-[16/10]" />
          <div className="placeholder mt-3 h-5 w-1/2" />
          <div className="placeholder mt-2 h-4 w-full" />
        </div>
      ))}
    </div>
  );
}
