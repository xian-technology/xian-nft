import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Pencil } from "lucide-react";
import { ActivityFeed, ActivityPlaceholder } from "../components/ActivityFeed";
import { CollectionGrid, CollectionGridPlaceholder, pieces } from "../components/CollectionCard";
import { EmptyState } from "../components/EmptyState";
import { Logo } from "../components/Logo";
import { Price } from "../components/Price";
import { Snek } from "../components/Snek";
import { TokenGrid, TokenGridPlaceholder } from "../components/TokenCard";
import { TokenMedia } from "../components/TokenMedia";
import { useLoaded } from "../hooks/useLoaded";
import { useMarket } from "../hooks/useMarket";
import { loadActivity } from "../lib/activity";
import { arrangeTokens, loadShowcase } from "../lib/market";
import type { ContractMetadata } from "../lib/nft";
import { tokenPath } from "../lib/routes";
import type { ScopedToken } from "../lib/tokens";

const HERO_PICKS = 4;
const ROW = 4;
const loadRecentActivity = () => loadActivity(6);

export default function Home() {
  const { collections, loadingCollections, items } = useMarket(loadShowcase, 8);
  const { data: activity } = useLoaded(loadRecentActivity);
  const popular = useMemo(
    () => items && arrangeTokens(items, { query: "", sort: "likes", forSale: false, collection: "" }),
    [items]
  );
  const anyForSale = !!popular?.some((item) => item.token.listing);

  return (
    <>
      <Hero picks={popular?.slice(0, HERO_PICKS) ?? null} collections={collections} />
      <div className="shell space-y-20 pt-16 md:space-y-28 md:pt-24">
        <Section title={anyForSale || !popular ? "For sale now" : "Latest art"} more="Open the market" to="/market">
          {!popular ? (
            <TokenGridPlaceholder count={ROW} />
          ) : popular.length === 0 ? (
            <EmptyState title="Nothing here yet" description="The first piece could be yours.">
              <Link to="/create?mode=draw" className="btn btn-primary">Draw something</Link>
            </EmptyState>
          ) : (
            <TokenGrid items={popular.slice(0, popular.length < 2 * ROW ? ROW : 2 * ROW)} />
          )}
        </Section>

        <WaysIn />

        <Section title="Collections" more="See all collections" to="/collections">
          {loadingCollections ? (
            <CollectionGridPlaceholder />
          ) : collections.length === 0 ? (
            <EmptyState title="No collections yet" description="Add one by its contract name to see it here.">
              <Link to="/create?mode=register" className="btn">Add a collection</Link>
            </EmptyState>
          ) : (
            <CollectionGrid collections={collections.slice(0, 3)} />
          )}
        </Section>

        <Section title="Just happened" more="All activity" to="/activity">
          {!activity ? (
            <ActivityPlaceholder rows={6} />
          ) : activity.length === 0 ? (
            <p className="text-muted">Sales, listings and new pieces will show up here.</p>
          ) : (
            <ActivityFeed items={activity} />
          )}
        </Section>
      </div>
    </>
  );
}

function Hero({ picks, collections }: { picks: ScopedToken[] | null; collections: ContractMetadata[] }) {
  const total = collections.reduce((sum, collection) => sum + collection.tokenCount, 0);
  return (
    <section className="border-b border-line bg-base-200">
      <div className="shell grid items-center gap-x-16 gap-y-10 py-10 md:grid-cols-[1.05fr_1fr] md:py-14">
        <div className="space-y-6">
          <h1 className="text-[clamp(2.6rem,6.2vw,5rem)] leading-[0.98] font-extrabold tracking-[-0.035em]">
            Collect art that lives on the chain
          </h1>
          <p className="max-w-lg text-lg text-muted">
            PixelSnek is the NFT market on Xian. Artwork can be stored whole inside the contract, so
            there is no link that can break. Buy a piece, or draw one here and mint it.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/market" className="btn btn-primary min-h-12 px-6">Browse the market</Link>
            <Link to="/create?mode=draw" className="btn min-h-12 bg-panel px-6">
              <Pencil size={16} /> Draw a piece
            </Link>
          </div>
          {total > 0 && (
            <p className="text-sm text-muted">
              {pieces(total)} in {collections.length === 1 ? "1 collection" : `${collections.length} collections`}
            </p>
          )}
        </div>
        <Spotlight picks={picks} />
      </div>
    </section>
  );
}

/** The featured piece, guarded by the snake. */
function Spotlight({ picks }: { picks: ScopedToken[] | null }) {
  const [chosen, setChosen] = useState(0);
  const item = picks?.[chosen];

  return (
    <div className="mx-auto w-full max-w-lg min-w-0">
      <div className="relative aspect-square">
        <Snek cells={36} length={14} lap={26} track className="absolute inset-0 size-full" />
        <div className="absolute inset-[5.5%] bg-panel">
          {item ? (
            <Link
              key={chosen}
              to={tokenPath(item.collection.contract, item.token.metadata.tokenId)}
              className="rise block size-full"
            >
              <TokenMedia token={item.token.metadata} preview />
            </Link>
          ) : (
            <div className={`grid size-full place-items-center ${picks ? "" : "placeholder"}`}>
              {picks && <Logo size={160} />}
            </div>
          )}
        </div>
      </div>
      {item && (
        <div className="mt-3 flex items-center justify-between gap-4 px-[2%]">
          <div className="min-w-0">
            <p className="truncate font-bold">{item.token.metadata.name}</p>
            <p className="text-[0.9375rem]">
              {item.token.listing ? (
                <Price amount={item.token.listing.price} currency={item.token.listing.currencyContract} />
              ) : (
                <span className="text-muted">{item.collection.name}</span>
              )}
            </p>
          </div>
          {picks.length > 1 && (
            <div className="flex shrink-0 gap-2" role="group" aria-label="Featured pieces">
              {picks.map((pick, index) => (
                <button
                  key={`${pick.collection.contract}:${pick.token.metadata.tokenId}`}
                  type="button"
                  aria-label={pick.token.metadata.name}
                  aria-pressed={index === chosen}
                  onClick={() => setChosen(index)}
                  className={`size-11 overflow-hidden border-2 bg-panel transition-[border-color,opacity] ${
                    index === chosen ? "border-base-content" : "border-transparent opacity-60 hover:opacity-100"
                  }`}
                >
                  <span className="pointer-events-none block size-full overflow-hidden text-[0]">
                    <TokenMedia token={pick.token.metadata} preview />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const WAYS = [
  {
    title: "Collect",
    text: "Pick a piece, check its history, and buy it with XIAN from your wallet.",
    to: "/market",
    action: "Find a piece"
  },
  {
    title: "Sell",
    text: "Open a piece you own and set a price. It stays in your wallet until someone buys it.",
    to: "/profile",
    action: "See what you own"
  },
  {
    title: "Create",
    text: "Upload a file or draw pixel art, frame by frame. You can earn a royalty on later sales.",
    to: "/create",
    action: "Start creating"
  },
  {
    title: "Run a collection",
    text: "Bring your own XSC-0005 contract. You decide what gets minted into it.",
    to: "/create?mode=register",
    action: "Add a collection"
  }
];

function WaysIn() {
  return (
    <section aria-label="What you can do here" className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {WAYS.map(({ title, text, to, action }) => (
        <div key={title} className="flex flex-col border-t-2 border-base-content pt-4">
          <h2 className="text-2xl">{title}</h2>
          <p className="mt-2 mb-4 text-muted">{text}</p>
          <Link to={to} className="text-link mt-auto self-start">{action}</Link>
        </div>
      ))}
    </section>
  );
}

function Section({ title, more, to, children }: {
  title: string;
  more: string;
  to: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-3xl md:text-4xl">{title}</h2>
        <Link to={to} className="group inline-flex items-center gap-1.5 font-semibold">
          {more} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
      {children}
    </section>
  );
}
