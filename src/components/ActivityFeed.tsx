import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Flame, Heart, ShoppingBag, Sparkles, Tag } from "lucide-react";
import type { ActivityItem, ActivityKind } from "../lib/activity";
import { timeAgo } from "../lib/format";
import { tokenPath } from "../lib/routes";
import { AddressLink } from "./AddressLink";
import { Price } from "./Price";

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  sale: "Sold",
  list: "Listed",
  mint: "Minted",
  transfer: "Transferred",
  like: "Liked",
  burn: "Burned"
};

const ICONS: Record<ActivityKind, typeof Tag> = {
  sale: ShoppingBag,
  list: Tag,
  mint: Sparkles,
  transfer: ArrowRight,
  like: Heart,
  burn: Flame
};

/** Events as readable lines: what happened, to which piece, between whom. */
export function ActivityFeed({ items, showToken = true }: { items: ActivityItem[]; showToken?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((item, index) => (
        <ActivityRow key={item.id} item={item} index={index} showToken={showToken} />
      ))}
    </ul>
  );
}

function ActivityRow({ item, index, showToken }: { item: ActivityItem; index: number; showToken: boolean }) {
  const Icon = ICONS[item.kind];
  const from = item.from || item.seller || item.account;
  const to = item.to || item.buyer;
  return (
    <li
      className="rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 md:grid-cols-[auto_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_6rem]"
      style={{ "--i": index } as CSSProperties}
    >
      <span className={`notch grid size-9 place-items-center [--n:3px] ${item.kind === "sale" ? "bg-accent text-accent-content" : "bg-base-200"}`}>
        <Icon size={16} />
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {ACTIVITY_LABELS[item.kind]}
          {showToken && (
            <Link to={tokenPath(item.contract, item.tokenId)} className="ml-1.5 hover:underline">
              {item.tokenId}
            </Link>
          )}
        </p>
        {showToken && <p className="truncate text-sm text-muted">{item.contract}</p>}
      </div>
      <div className="order-last col-span-2 col-start-2 flex min-w-0 items-center gap-2 text-sm md:order-none md:col-span-1 md:col-start-auto">
        {from && <AddressLink address={from} />}
        {from && to && <ArrowRight size={14} className="shrink-0 text-muted" />}
        {to && <AddressLink address={to} />}
      </div>
      <span className="text-right">
        {item.price != null && <Price amount={item.price} currency={item.currencyContract} />}
      </span>
      <time dateTime={item.timestamp} title={item.timestamp} className="hidden text-right text-sm text-muted md:block">
        {timeAgo(item.timestamp)}
      </time>
    </li>
  );
}

export function ActivityPlaceholder({ rows }: { rows: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading activity">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="placeholder h-14" />)}
    </div>
  );
}
