import { useEffect, useState } from "react";
import { probeIndexer } from "../lib/rpc";
import { subscribeRpcEpoch } from "../lib/xian";
import { Notice } from "./Notice";

/**
 * Renders a thin banner across the top of the app when the configured
 * RPC node doesn't expose the indexer endpoints PixelSnek depends on
 * (discovery, activity feed, profile lookups). Without indexer support
 * we degrade gracefully — but tell the user why parts of the UI are empty
 * instead of leaving them to guess.
 *
 * Re-probes once per RPC epoch (whenever the user switches RPC URLs).
 */
export function IndexerStatusBanner() {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    function refresh() {
      void probeIndexer().then((ok) => {
        if (!cancelled) setAvailable(ok);
      });
    }
    refresh();
    const unsub = subscribeRpcEpoch(refresh);
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  if (available !== false) return null;

  return (
    <Notice>
      This node has no indexer, so the market, activity and profiles may look empty. Set an indexed
      node in <code>pixelsnek.rpc</code> to see everything.
    </Notice>
  );
}
