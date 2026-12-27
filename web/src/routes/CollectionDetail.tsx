import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink, Plus, Settings2 } from "lucide-react";
import { AddressLink } from "../components/AddressLink";
import { CollectionImage } from "../components/CollectionImage";
import { CopyButton } from "../components/CopyButton";
import { EmptyState } from "../components/EmptyState";
import { Facts } from "../components/Facts";
import { Notice } from "../components/Notice";
import { OperatorPanel } from "../components/OperatorPanel";
import { RefreshButton } from "../components/RefreshButton";
import { Segmented } from "../components/Segmented";
import { SnekLoader } from "../components/Snek";
import { TokenFilters } from "../components/TokenFilters";
import { TokenGrid, TokenGridPlaceholder } from "../components/TokenCard";
import { useCollection } from "../hooks/useCollection";
import { usePictures } from "../hooks/usePictures";
import { useWallet } from "../hooks/useWallet";
import { resolveMedia } from "../lib/content";
import { isSameAddress } from "../lib/format";
import { arrangeTokens, type SortKey } from "../lib/market";
import type { ContractMetadata } from "../lib/nft";
import { allowCollection, mayLoad } from "../lib/pictures";
import type { ScopedToken } from "../lib/tokens";
import { safeExternalUrl, safeMediaUrl } from "../lib/urls";

export default function CollectionDetail() {
  const contract = useParams<{ contract: string }>().contract!;
  const { metadata, tokens, totalIds, hasMore, loadMore, loadingMore, loading, error, refresh } =
    useCollection(contract);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [sale, setSale] = useState<"all" | "for-sale">("all");

  const items = useMemo(
    () => (metadata ? tokens.map((token) => ({ token, collection: metadata })) : []),
    [tokens, metadata]
  );
  const shown = useMemo(
    () => arrangeTokens(items, { query, sort, forSale: sale === "for-sale", collection: "" }),
    [items, query, sort, sale]
  );

  if (!metadata) return <MissingCollection contract={contract} loading={loading} error={error} onRetry={refresh} />;

  return (
    <div className="shell pt-8 md:pt-12">
      <CollectionHeader metadata={metadata} listed={items.filter((item) => item.token.listing).length} onChanged={refresh} />
      {error && <div className="mb-6"><Notice>{error}</Notice></div>}
      <WaitingPictures collection={metadata} items={items} />
      <TokenFilters query={query} onQuery={setQuery} sort={sort} onSort={setSort}>
        <Segmented
          label="Sale state"
          options={[{ value: "all", label: "All" }, { value: "for-sale", label: "For sale" }]}
          value={sale}
          onChange={setSale}
        />
        <RefreshButton loading={loading} onClick={refresh} />
      </TokenFilters>

      {shown.length > 0 ? (
        <TokenGrid items={shown} showCollection={false} />
      ) : loading ? (
        <TokenGridPlaceholder />
      ) : items.length > 0 ? (
        <EmptyState title="No piece matches" description="Try another search, or show all pieces." />
      ) : (
        <EmptyState title="This collection is empty" description="New pieces appear here as soon as they are minted." />
      )}

      {hasMore && (
        <div className="mt-12 text-center">
          <button type="button" className="btn" onClick={loadMore} disabled={loadingMore}>
            {loadingMore && <SnekLoader />} Show more ({tokens.length} of {totalIds})
          </button>
        </div>
      )}
    </div>
  );
}

/** Says once for the whole collection what its cards cannot explain. */
function WaitingPictures({ collection, items }: { collection: ContractMetadata; items: ScopedToken[] }) {
  const permission = usePictures();
  const urls = useMemo(
    () => [safeMediaUrl(collection.image), ...items.map(({ token }) => resolveMedia(token.metadata).url)],
    [collection.image, items]
  );
  if (urls.every((url) => !url || mayLoad(permission, url, collection.contract))) return null;
  return (
    <div className="mb-6">
      <Notice action={<button type="button" className="btn btn-primary btn-sm" onClick={() => allowCollection(collection.contract)}>Load them</button>}>
        Some pictures here are not on the chain, but on other servers. Those would see your internet address.
      </Notice>
    </div>
  );
}

function CollectionHeader({ metadata, listed, onChanged }: {
  metadata: ContractMetadata;
  listed: number;
  onChanged: () => void;
}) {
  const { account } = useWallet();
  const [managing, setManaging] = useState(false);
  const website = safeExternalUrl(metadata.website);
  const isOperator = isSameAddress(metadata.operator, account);
  const canMint = isOperator || metadata.openMinting;

  return (
    <header className="mb-10 grid items-start gap-6 border-b border-line pb-10 sm:grid-cols-[auto_minmax(0,1fr)] md:gap-10">
      <div className="notch size-32 bg-base-200 md:size-52 md:[--n:8px]">
        <CollectionImage collection={metadata} />
      </div>
      <div className="min-w-0 space-y-4">
        <h1 className="text-4xl wrap-anywhere md:text-5xl">{metadata.name}</h1>
        {metadata.description && <p className="max-w-2xl text-lg wrap-anywhere text-muted">{metadata.description}</p>}
        <Facts
          facts={[
            ["Pieces", metadata.tokenCount],
            ["For sale", listed],
            ["Run by", <AddressLink address={metadata.operator} />],
            ["Who can mint", metadata.openMinting ? "Every artist" : "Only who runs it"],
            ["Contract", <CopyButton value={metadata.contract} label="contract name">{metadata.contract}</CopyButton>]
          ]}
        />
        {(canMint || website) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {canMint && (
              <Link to={`/create?collection=${metadata.contract}`} className="btn btn-primary">
                <Plus size={16} /> Mint into this collection
              </Link>
            )}
            {isOperator && (
              <button type="button" className="btn" onClick={() => setManaging(true)}>
                <Settings2 size={16} /> Manage
              </button>
            )}
            {website && (
              <a href={website} target="_blank" rel="noreferrer" className="btn">
                Website <ExternalLink size={14} />
              </a>
            )}
          </div>
        )}
      </div>
      {managing && <OperatorPanel metadata={metadata} onClose={() => setManaging(false)} onChanged={onChanged} />}
    </header>
  );
}

function MissingCollection({ contract, loading, error, onRetry }: {
  contract: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="shell space-y-10 pt-12">
        <div className="flex gap-8">
          <div className="placeholder notch size-32 shrink-0 md:size-52" />
          <div className="flex-1 space-y-4">
            <div className="placeholder h-12 w-2/3" />
            <div className="placeholder h-6 w-full max-w-xl" />
          </div>
        </div>
        <TokenGridPlaceholder />
      </div>
    );
  }
  return (
    <div className="shell">
      <EmptyState
        title={error ? "Could not load this collection" : "No such collection"}
        description={error ?? `"${contract}" is not an XSC-0005 collection on this network.`}
      >
        {error && <button type="button" className="btn btn-primary" onClick={onRetry}>Try again</button>}
        <Link to="/collections" className="btn">All collections</Link>
      </EmptyState>
    </div>
  );
}
