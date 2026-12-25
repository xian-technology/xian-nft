import { RefreshCw } from "lucide-react";
import { SnekLoader } from "./Snek";

export function RefreshButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn-icon" onClick={onClick} disabled={loading} aria-label="Refresh" title="Refresh">
      {loading ? <SnekLoader className="size-5" /> : <RefreshCw size={18} />}
    </button>
  );
}
