import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, Wallet } from "lucide-react";
import { useWallet } from "../hooks/useWallet";
import { shortAddress } from "../lib/format";
import { Avatar } from "./Avatar";
import { CopyButton } from "./CopyButton";
import { SnekLoader } from "./Snek";

export function WalletButton() {
  const wallet = useWallet();
  if (wallet.account) return <AccountMenu account={wallet.account} chainId={wallet.chainId} onDisconnect={wallet.disconnect} />;

  const label = wallet.info?.locked ? "Unlock wallet" : "Connect wallet";
  return (
    <button type="button" className="btn btn-primary btn-sm whitespace-nowrap" onClick={wallet.connect} disabled={wallet.connecting}>
      {wallet.connecting ? <SnekLoader /> : <Wallet size={16} />}
      {wallet.connecting ? "Connecting" : label}
    </button>
  );
}

function AccountMenu({ account, chainId, onDisconnect }: {
  account: string;
  chainId: string | null;
  onDisconnect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const items = [
    { to: "/profile", label: "Your art" },
    { to: "/profile?tab=listed", label: "Your listings" },
    { to: "/create", label: "Create" }
  ];

  return (
    <div ref={menu} className="relative">
      <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar address={account} className="size-5" />
        {shortAddress(account)}
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="panel rise absolute right-0 mt-2 w-60 py-1.5 shadow-xl shadow-black/10">
          {items.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center px-4 font-semibold hover:bg-base-200 focus-visible:-outline-offset-2"
            >
              {label}
            </Link>
          ))}
          <div className="mt-1.5 border-t border-line px-4 pt-1.5 text-sm">
            <CopyButton value={account} label="your address">Copy address</CopyButton>
            {chainId && <p className="pb-1.5 text-muted">Network: {chainId}</p>}
          </div>
          <button
            type="button"
            className="mt-1.5 flex min-h-11 w-full items-center gap-2 border-t border-line px-4 font-semibold hover:bg-base-200 focus-visible:-outline-offset-2"
            onClick={onDisconnect}
          >
            <LogOut size={16} /> Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
