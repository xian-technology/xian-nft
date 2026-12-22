import { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Avatar } from "../components/Avatar";
import { CopyButton } from "../components/CopyButton";
import { EmptyState } from "../components/EmptyState";
import { Segmented } from "../components/Segmented";
import { TokenGrid, TokenGridPlaceholder } from "../components/TokenCard";
import { useCollections } from "../hooks/useCollections";
import { useProfile } from "../hooks/useProfile";
import { useWallet } from "../hooks/useWallet";
import { isSameAddress, shortAddress } from "../lib/format";
import type { ScopedToken } from "../lib/tokens";

const TABS = {
  owned: {
    label: "Owned",
    includes: ({ token }: ScopedToken, account: string) => isSameAddress(token.metadata.owner, account),
    empty: "No art yet",
    hint: "Pieces you buy, receive or mint for yourself show up here."
  },
  listed: {
    label: "For sale",
    includes: ({ token }: ScopedToken, account: string) => isSameAddress(token.listing?.seller, account),
    empty: "Nothing for sale",
    hint: "Open a piece you own and choose a price to sell it."
  },
  created: {
    label: "Created",
    includes: ({ token }: ScopedToken, account: string) => isSameAddress(token.metadata.creator, account),
    empty: "Nothing created yet",
    hint: "Upload a file or draw pixel art to mint your first piece."
  }
};

type Tab = keyof typeof TABS;
const TAB_KEYS = Object.keys(TABS) as Tab[];

export default function Profile() {
  const wallet = useWallet();
  const account = useParams<{ address?: string }>().address ?? wallet.account;
  if (account) return <Portfolio account={account} isSelf={isSameAddress(wallet.account, account)} />;
  return (
    <div className="shell">
      <EmptyState
        title="Your art, in one place"
        description="Connect your wallet to see the pieces you own, sell and created."
      >
        <button type="button" className="btn btn-primary" onClick={wallet.connect} disabled={wallet.connecting}>
          Connect wallet
        </button>
        <Link to="/market" className="btn">Browse the market</Link>
      </EmptyState>
    </div>
  );
}

function Portfolio({ account, isSelf }: { account: string; isSelf: boolean }) {
  const { collections, loading: loadingCollections } = useCollections();
  const { tokens, loading } = useProfile(account, collections);
  const [params, setParams] = useSearchParams();
  const tab = TAB_KEYS.find((key) => key === params.get("tab")) ?? "owned";

  const byTab = useMemo(() => {
    const select = (key: Tab) => (tokens ?? []).filter((item) => TABS[key].includes(item, account));
    return { owned: select("owned"), listed: select("listed"), created: select("created") };
  }, [tokens, account]);
  const pending = loadingCollections || loading || tokens === null;
  const items = byTab[tab];

  return (
    <div className="shell">
      <header className="flex items-center gap-5 pt-10 pb-8 md:gap-7 md:pt-14">
        <div className="notch size-20 md:size-28">
          <Avatar address={account} className="size-full" />
        </div>
        <div className="min-w-0">
          <h1 className="text-3xl md:text-5xl">{isSelf ? "Your art" : shortAddress(account)}</h1>
          <CopyButton value={account} label="address">
            {isSelf ? shortAddress(account) : "Copy full address"}
          </CopyButton>
        </div>
      </header>

      <div className="mb-8 max-w-md">
        <Segmented
          label="Pieces"
          options={TAB_KEYS.map((key) => ({
            value: key,
            label: TABS[key].label,
            count: pending ? null : byTab[key].length
          }))}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
        />
      </div>

      {pending ? (
        <TokenGridPlaceholder count={4} />
      ) : items.length > 0 ? (
        <TokenGrid key={tab} items={items} />
      ) : (
        <EmptyState title={TABS[tab].empty} description={isSelf ? TABS[tab].hint : undefined}>
          {isSelf && (
            <>
              <Link to="/market" className="btn btn-primary">Browse the market</Link>
              <Link to="/create" className="btn">Create a piece</Link>
            </>
          )}
        </EmptyState>
      )}
    </div>
  );
}
