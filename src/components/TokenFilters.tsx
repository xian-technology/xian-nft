import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { SORT_LABELS, type SortKey } from "../lib/market";

/** Search and sorting shared by every token grid. */
export function TokenFilters({ query, onQuery, sort, onSort, children }: {
  query: string;
  onQuery: (query: string) => void;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  /** Extra filters of one page. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 pb-8">
      <div className="relative min-w-0 flex-1 basis-64">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          className="control pl-11"
          aria-label="Search by name or attribute"
          placeholder="Search by name or attribute"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
        />
      </div>
      {children}
      <select
        className="control w-auto min-w-28 grow basis-0 sm:grow-0 sm:basis-auto"
        aria-label="Sort by"
        value={sort}
        onChange={(event) => onSort(event.target.value as SortKey)}
      >
        {Object.entries(SORT_LABELS).map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
    </div>
  );
}
