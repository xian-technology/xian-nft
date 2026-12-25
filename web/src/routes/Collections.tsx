import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { CollectionGrid, CollectionGridPlaceholder } from "../components/CollectionCard";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { RefreshButton } from "../components/RefreshButton";
import { useCollections } from "../hooks/useCollections";

export default function Collections() {
  const { collections, loading, refresh } = useCollections();
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return collections.filter((collection) =>
      [collection.name, collection.symbol, collection.contract, collection.description].some((value) =>
        value.toLowerCase().includes(text)
      )
    );
  }, [collections, query]);

  return (
    <div className="shell">
      <PageHeader title="Collections" description="Each one is a contract on Xian, checked against the XSC-0005 standard.">
        <RefreshButton loading={loading} onClick={refresh} />
        <Link to="/create?mode=register" className="btn"><Plus size={16} /> Add a collection</Link>
      </PageHeader>
      <div className="relative mb-8 max-w-md">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          className="control pl-11"
          aria-label="Search collections"
          placeholder="Search collections"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {loading && collections.length === 0 ? (
        <CollectionGridPlaceholder />
      ) : shown.length > 0 ? (
        <CollectionGrid collections={shown} />
      ) : collections.length > 0 ? (
        <EmptyState title="No collection matches" description={`Nothing found for "${query}".`}>
          <button type="button" className="btn" onClick={() => setQuery("")}>Clear search</button>
        </EmptyState>
      ) : (
        <EmptyState
          title="No collections yet"
          description="Collections appear here when they are used on the chain. If you know a contract name, you can add it yourself."
        >
          <Link to="/create?mode=register" className="btn btn-primary">Add a collection</Link>
        </EmptyState>
      )}
    </div>
  );
}
