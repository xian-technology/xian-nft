import { usePictures } from "../hooks/usePictures";
import { fallbackDataUrl } from "../lib/content";
import type { ContractMetadata } from "../lib/nft";
import { mayLoad } from "../lib/pictures";
import { safeMediaUrl } from "../lib/urls";
import { NotLoaded } from "./OtherServer";

export function CollectionImage({ collection }: { collection: ContractMetadata }) {
  const permission = usePictures();
  const fallback = fallbackDataUrl(collection.contract);
  const url = safeMediaUrl(collection.image);
  if (url && !mayLoad(permission, url, collection.contract)) return <NotLoaded fallback={fallback} label="" />;
  return (
    <img
      src={url ?? fallback}
      alt=""
      className="size-full object-cover"
      onError={(event) => {
        event.currentTarget.src = fallback;
      }}
    />
  );
}
