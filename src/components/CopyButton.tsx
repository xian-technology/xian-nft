import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyToClipboard } from "../lib/format";

const CONFIRMATION_MS = 1400;

/** Shows a short text and copies the full value behind it. */
export function CopyButton({ value, label, children }: {
  value: string;
  /** What is copied, for the tooltip and screen readers. */
  label: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!(await copyToClipboard(value))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), CONFIRMATION_MS);
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={`Copy ${label}`}
      aria-label={copied ? "Copied" : `Copy ${label}`}
      className="inline-flex min-h-8 min-w-0 items-center gap-1.5 text-muted transition-colors hover:text-base-content"
    >
      {children && <span className="truncate">{children}</span>}
      {copied ? <Check size={14} className="pop shrink-0 text-snek" /> : <Copy size={14} className="shrink-0" />}
    </button>
  );
}
