import { useState, type ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Flame, KeyRound, PenLine, Send } from "lucide-react";
import { useTransaction } from "../hooks/useTransaction";
import { burn, type TokenMetadata } from "../lib/nft";
import { collectionPath } from "../lib/routes";
import { ApprovalsDialog } from "./ApprovalsDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { ProofDialog } from "./ProofDialog";
import { TransferDialog } from "./TransferDialog";

type Tool = "transfer" | "approvals" | "proof" | "burn";

const TOOLS: { key: Tool; icon: ComponentType<{ size?: number }>; label: string; hint: string }[] = [
  { key: "transfer", icon: Send, label: "Send to someone", hint: "Give it to another address" },
  { key: "approvals", icon: KeyRound, label: "Access", hint: "Let another account move it for you" },
  { key: "proof", icon: PenLine, label: "Ownership proof", hint: "Attach a public message as the owner" },
  { key: "burn", icon: Flame, label: "Burn", hint: "Destroy it for good" }
];

/** The less common things an owner can do, each with a plain explanation. */
export function OwnerTools({ token, onChanged }: { token: TokenMetadata; onChanged: () => void }) {
  const [tool, setTool] = useState<Tool | null>(null);
  const { busy, send } = useTransaction<"burn">();
  const navigate = useNavigate();
  const close = () => setTool(null);

  async function burnToken() {
    const messages = { done: "Burned", detail: token.name, failed: "Could not burn this piece" };
    if (await send("burn", (signer) => burn(signer, token.contract, token.tokenId), messages)) {
      // The page of a burned piece has nothing left to show.
      navigate(collectionPath(token.contract), { replace: true });
    }
  }

  return (
    <section>
      <h2 className="mb-3 text-xl">Manage your piece</h2>
      <ul className="divide-y divide-line border-y border-line">
        {TOOLS.map(({ key, icon: Icon, label, hint }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => setTool(key)}
              className="group flex min-h-15 w-full items-center gap-4 py-2 text-left"
            >
              <Icon size={18} />
              <span className="flex-1">
                <span className="block font-semibold group-hover:underline">{label}</span>
                <span className="block text-sm text-muted">{hint}</span>
              </span>
              <ChevronRight size={18} className="text-muted transition-transform group-hover:translate-x-1" />
            </button>
          </li>
        ))}
      </ul>
      {tool === "transfer" && <TransferDialog token={token} onClose={close} onTransferred={onChanged} />}
      {tool === "approvals" && <ApprovalsDialog token={token} onClose={close} />}
      {tool === "proof" && <ProofDialog token={token} onClose={close} onSaved={onChanged} />}
      {tool === "burn" && (
        <ConfirmDialog
          title={`Burn ${token.name || token.tokenId}?`}
          description="This destroys the piece on the chain. Nobody can bring it back, including you."
          action="Burn it"
          busy={busy !== null}
          onConfirm={burnToken}
          onClose={close}
        />
      )}
    </section>
  );
}
