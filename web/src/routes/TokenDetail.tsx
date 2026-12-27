import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { Hourglass, ShieldAlert, ShieldCheck } from "lucide-react";
import { ActivityFeed, ActivityPlaceholder } from "../components/ActivityFeed";
import { AddressLink } from "../components/AddressLink";
import { CopyButton } from "../components/CopyButton";
import { EmptyState } from "../components/EmptyState";
import { Facts } from "../components/Facts";
import { OwnerTools } from "../components/OwnerTools";
import { PixelBurst } from "../components/PixelBurst";
import { SalePanel } from "../components/SalePanel";
import { TiltFrame } from "../components/TiltFrame";
import { TokenMedia, useIsStillArt } from "../components/TokenMedia";
import { LikeButton } from "../components/LikeButton";
import { useLoaded } from "../hooks/useLoaded";
import { useToken } from "../hooks/useToken";
import { useWallet } from "../hooks/useWallet";
import { loadTokenHistory } from "../lib/activity";
import { isSameAddress, timeAgo } from "../lib/format";
import type { TokenMetadata } from "../lib/nft";
import { collectionPath } from "../lib/routes";
import { safeExternalUrl } from "../lib/urls";
import { verifyTokenContent, type ContentVerification } from "../lib/verify";

function tokenIdFromPath(pathname: string): string | undefined {
  // React Router maps both encoded slashes and literal "%2F" to a slash in params.
  const segment = pathname.replace(/\/+$/, "").split("/").at(-1);
  try {
    return segment ? decodeURIComponent(segment) : undefined;
  } catch {
    return undefined;
  }
}

export default function TokenDetail() {
  const { contract } = useParams<{ contract: string }>();
  const { pathname, state } = useLocation();
  const tokenId = tokenIdFromPath(pathname);
  const { account } = useWallet();
  const { collection, token, listing, liked, loading, error, refresh } = useToken(contract, tokenId, account);

  if (!contract || !tokenId) {
    return <EmptyState title="Token not specified"><Link to="/market" className="btn">Browse the market</Link></EmptyState>;
  }
  // A refresh after a transaction keeps the page, and any open dialog, in place.
  if (loading && !token) return <TokenPlaceholder />;
  if (error || !token) {
    return (
      <EmptyState
        title={error ? "Could not load NFT" : "Token not found"}
        description={error
          ? "PixelSnek could not read this NFT from the network. Please try again."
          : "It may have been burned, or it never existed."}
      >
        {error && <button type="button" className="btn btn-primary" onClick={() => void refresh()}>Retry</button>}
        <Link to={collectionPath(contract)} className="btn">Back to the collection</Link>
      </EmptyState>
    );
  }

  const isOwner = isSameAddress(token.owner, account);
  return (
    <div className="shell pt-6 md:pt-10">
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="rise relative lg:sticky lg:top-24 lg:self-start">
          {state?.minted && <PixelBurst />}
          <Artwork token={token} />
          <Integrity token={token} />
        </div>

        <div className="min-w-0 space-y-8">
          <header className="space-y-3">
            <Link to={collectionPath(contract)} className="text-link inline-block">{collection?.name || contract}</Link>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-4xl wrap-anywhere md:text-5xl">{token.name || token.tokenId}</h1>
              <LikeButton token={token} liked={liked} onLiked={refresh} />
            </div>
            {token.description && <p className="text-lg wrap-anywhere whitespace-pre-wrap text-muted">{token.description}</p>}
          </header>

          <SalePanel token={token} listing={listing} minted={!!state?.minted} onChanged={refresh} />

          <Facts
            facts={[
              ["Owner", <AddressLink address={token.owner} />],
              ["Creator", <AddressLink address={token.creator} />],
              ["Minted", timeAgo(token.createdAt)],
              ["Royalty", royaltyText(token)]
            ]}
          />

          <Attributes attributes={token.attributes} />

          {token.proof && (
            <div className="border-l-4 border-accent pl-4">
              <h2 className="text-base">Proof from the owner</h2>
              <p className="mt-1 text-sm wrap-anywhere whitespace-pre-wrap text-muted">{token.proof}</p>
            </div>
          )}

          {isOwner && <OwnerTools token={token} onChanged={refresh} />}
          <OnChainDetails token={token} />
        </div>
      </div>
      <History token={token} />
    </div>
  );
}

function Attributes({ attributes }: Pick<TokenMetadata, "attributes">) {
  const traits = Object.entries(attributes);
  if (traits.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-base">Attributes</h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {traits.map(([name, value]) => (
          <div key={name} className="bg-base-200 px-4 py-3">
            <dt className="text-sm wrap-anywhere text-muted">{name}</dt>
            <dd className="font-semibold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function royaltyText({ royaltyBps }: TokenMetadata): string {
  return royaltyBps > 0 ? `${royaltyBps / 100}% of each sale` : "None";
}

function Artwork({ token }: { token: TokenMetadata }) {
  const media = <TokenMedia token={token} />;
  if (useIsStillArt(token)) return <TiltFrame>{media}</TiltFrame>;
  return <div className="notch aspect-square bg-base-200">{media}</div>;
}

/** Recomputes the content hash, so collectors know the art is what was minted. */
function Integrity({ token }: { token: TokenMetadata }) {
  const [result, setResult] = useState<ContentVerification>("unverifiable");

  useEffect(() => {
    let cancelled = false;
    void verifyTokenContent(token).then((verification) => {
      if (!cancelled) setResult(verification);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (result === "unverifiable") return null;
  if (result === "unfinished") {
    return (
      <p className="mt-4 flex items-center gap-2 text-sm">
        <Hourglass size={16} /> The artwork is not completely uploaded yet
      </p>
    );
  }
  return result === "verified" ? (
    <p className="mt-4 flex items-center gap-2 text-sm">
      <ShieldCheck size={16} className="text-snek" /> Stored on-chain, and it matches its fingerprint
    </p>
  ) : (
    <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-danger">
      <ShieldAlert size={16} /> The artwork does not match its on-chain fingerprint
    </p>
  );
}

function OnChainDetails({ token }: { token: TokenMetadata }) {
  const uri = safeExternalUrl(token.uri);
  const rows: [string, React.ReactNode][] = [
    ["Token ID", <CopyButton value={token.tokenId} label="token ID">{token.tokenId}</CopyButton>],
    ["Contract", <CopyButton value={token.contract} label="contract name">{token.contract}</CopyButton>],
    ["Format", token.mimeType],
    ["Encoding", token.encoding],
    ["Artwork can change", token.contentLocked ? "No, it is locked" : "Yes, it is not locked"]
  ];
  if (token.chunkCount > 1) rows.push(["Stored in parts", token.chunkCount]);
  if (token.contentHash) {
    rows.push(["SHA-256", <CopyButton value={token.contentHash} label="fingerprint">{token.contentHash}</CopyButton>]);
  }
  if (uri) rows.push(["Link", <a className="text-link truncate" href={uri} target="_blank" rel="noreferrer">{token.uri}</a>]);

  return (
    <details className="group border-y border-line">
      <summary className="flex min-h-14 list-none items-center justify-between font-semibold">
        On-chain details
        <span className="text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <dl className="pb-4 text-[0.9375rem]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid min-h-9 grid-cols-[10rem_minmax(0,1fr)] items-center gap-3">
            <dt className="text-muted">{label}</dt>
            <dd className="flex min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function History({ token }: { token: TokenMetadata }) {
  // Reading `token` anew after each transaction also refreshes its history.
  const load = useCallback(() => loadTokenHistory(token.contract, token.tokenId), [token]);
  const { data } = useLoaded(load);
  return (
    <section className="mt-20">
      <h2 className="mb-6 text-3xl">History</h2>
      {!data ? (
        <ActivityPlaceholder rows={3} />
      ) : data.length === 0 ? (
        <p className="text-muted">No recent events for this piece.</p>
      ) : (
        <ActivityFeed items={data} showToken={false} />
      )}
    </section>
  );
}

function TokenPlaceholder() {
  return (
    <div className="shell grid gap-14 pt-10 lg:grid-cols-[1.1fr_1fr]" role="status" aria-label="Loading">
      <div className="placeholder notch aspect-square" />
      <div className="space-y-5">
        <div className="placeholder h-5 w-32" />
        <div className="placeholder h-12 w-2/3" />
        <div className="placeholder h-5 w-full" />
        <div className="placeholder h-40 w-full" />
      </div>
    </div>
  );
}
