import { useEffect, useState } from "react";
import { probeNode, type NodeStatus } from "../lib/rpc";
import { getRpcUrl, subscribeRpcEpoch } from "../lib/xian";
import { Notice } from "./Notice";

/** Explains empty pages: the node does not answer, or it runs without its index. */
export function NodeStatusBanner() {
  const [status, setStatus] = useState<NodeStatus>("ready");

  useEffect(() => {
    let cancelled = false;
    function refresh() {
      void probeNode().then((result) => {
        if (!cancelled) setStatus(result);
      });
    }
    refresh();
    const unsub = subscribeRpcEpoch(refresh);
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  if (status === "ready") return null;
  if (status === "no-index") {
    return (
      <Notice>
        This Xian node does not keep a history of events, so the market, activity and profiles stay
        empty. Its operator can turn that on with the node's BDS service.
      </Notice>
    );
  }
  return (
    <Notice
      action={
        <button type="button" className="btn btn-sm bg-panel" onClick={() => window.location.reload()}>Try again</button>
      }
    >
      The Xian node at <code>{getRpcUrl()}</code> does not answer, so there is nothing to show right now.
    </Notice>
  );
}
