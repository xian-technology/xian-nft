import { fallbackDataUrl } from "../lib/content";
import type { ContractMetadata } from "../lib/nft";
import { safeMediaUrl } from "../lib/urls";

export function CollectionImage({ collection }: { collection: ContractMetadata }) {
  const fallback = fallbackDataUrl(collection.contract);
  return (
    <img
      src={safeMediaUrl(collection.image) ?? fallback}
      alt=""
      className="size-full object-cover"
      onError={(event) => {
        event.currentTarget.src = fallback;
      }}
    />
  );
}
