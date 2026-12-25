import { useState } from "react";
import { ACTIVITY_LABELS, ActivityFeed, ActivityPlaceholder } from "../components/ActivityFeed";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { RefreshButton } from "../components/RefreshButton";
import { Segmented } from "../components/Segmented";
import { useLoaded } from "../hooks/useLoaded";
import { loadActivity, type ActivityKind } from "../lib/activity";
import { ACTIVITY_PAGE_SIZE } from "../lib/constants";

type Shown = ActivityKind | "all";

const OPTIONS: { value: Shown; label: string }[] = [
  { value: "all", label: "All" },
  ...Object.entries(ACTIVITY_LABELS).map(([kind, label]) => ({ value: kind as ActivityKind, label }))
];

const loadPage = () => loadActivity(ACTIVITY_PAGE_SIZE * 2);

export default function Activity() {
  const { data, loading, reload } = useLoaded(loadPage);
  const [kind, setKind] = useState<Shown>("all");
  const shown = data?.filter((item) => kind === "all" || item.kind === kind);

  return (
    <div className="shell">
      <PageHeader title="Activity" description="What is being bought, listed and made, newest first.">
        <RefreshButton loading={loading} onClick={reload} />
      </PageHeader>
      <div className="no-scrollbar -mx-4 mb-6 overflow-x-auto px-4">
        <div className="w-max">
          <Segmented label="Kind of event" options={OPTIONS} value={kind} onChange={setKind} />
        </div>
      </div>
      {!shown ? (
        <ActivityPlaceholder rows={10} />
      ) : shown.length === 0 ? (
        <EmptyState
          title="Nothing to show"
          description="Events appear here once a collection is used on this network. The node needs an indexer for this list."
        />
      ) : (
        <ActivityFeed key={kind} items={shown} />
      )}
    </div>
  );
}
