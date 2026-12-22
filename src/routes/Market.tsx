import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { RefreshButton } from "../components/RefreshButton";
import { TokenFilters } from "../components/TokenFilters";
import { TokenGrid, TokenGridPlaceholder } from "../components/TokenCard";
import { useMarket } from "../hooks/useMarket";
import { useWallet } from "../hooks/useWallet";
import { arrangeTokens, isBuyableBy, loadMarket, SORT_LABELS, type SortKey } from "../lib/market";

const LISTINGS_PER_COLLECTION = 50;

function sortFrom(value: string | null): SortKey {
  return value !== null && Object.hasOwn(SORT_LABELS, value) ? (value as SortKey) : "newest";
}

/** Everything this visitor can buy. The filters live in the address, so a view can be shared. */
export default function Market() {
  const { account } = useWallet();
  const { collections, items, loading, refresh } = useMarket(loadMarket, LISTINGS_PER_COLLECTION);
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const collection = params.get("collection") ?? "";
  const sort = sortFrom(params.get("sort"));

  function setFilter(name: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    }, { replace: true });
  }

  const buyable = useMemo(
    () => items?.filter(({ token }) => token.listing && isBuyableBy(token.listing, account)),
    [items, account]
  );
  const shown = useMemo(
    () => buyable && arrangeTokens(buyable, { query, collection, sort, forSale: true }),
    [buyable, query, collection, sort]
  );

  return (
    <div className="shell">
      <PageHeader title="Market" description="Every piece you can buy right now, from all collections.">
        <RefreshButton loading={loading} onClick={refresh} />
      </PageHeader>
      <TokenFilters
        query={query}
        onQuery={(value) => setFilter("q", value)}
        sort={sort}
        onSort={(value) => setFilter("sort", value)}
      >
        <select
          className="control w-auto min-w-28 grow basis-0 sm:grow-0 sm:basis-auto"
          aria-label="Collection"
          value={collection}
          onChange={(event) => setFilter("collection", event.target.value)}
        >
          <option value="">All collections</option>
          {collections.map(({ contract, name }) => <option key={contract} value={contract}>{name}</option>)}
        </select>
      </TokenFilters>

      {!shown || !buyable ? (
        <TokenGridPlaceholder />
      ) : shown.length > 0 ? (
        <TokenGrid items={shown} />
      ) : buyable.length > 0 ? (
        <EmptyState title="No piece matches" description="Try another search or collection.">
          <button type="button" className="btn" onClick={() => setParams({}, { replace: true })}>
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <EmptyState title="Nothing is for sale" description="Own a piece? Open it and set a price to be the first.">
          <Link to="/profile" className="btn btn-primary">See what you own</Link>
          <Link to="/collections" className="btn">Browse collections</Link>
        </EmptyState>
      )}
    </div>
  );
}
