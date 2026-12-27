import { useEffect, useState } from "react";
import { useToasts } from "../hooks/useToasts";
import { errorMessage } from "../hooks/useTransaction";
import { useWallet } from "../hooks/useWallet";
import { LINKS } from "../lib/constants";
import { Dialog, DialogActions } from "./Dialog";

/** Explains a failed connection, wherever on the site it was started. */
export function WalletNotices() {
  const { error, status } = useWallet();
  const { push } = useToasts();
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (!error) return;
    if (status === "missing") setShowHelp(true);
    else push({ kind: "error", title: "Wallet not connected", message: errorMessage(error) });
  }, [error, status, push]);

  if (!showHelp) return null;
  return (
    <Dialog
      title="You need a Xian wallet"
      description="Your wallet holds your art and approves every purchase. No wallet was found in this browser."
      onClose={() => setShowHelp(false)}
    >
      <ol className="list-decimal space-y-2 pl-5 marker:font-bold">
        <li>Install the Xian wallet extension.</li>
        <li>Create an account, or restore one you have.</li>
        <li>Come back here and connect.</li>
      </ol>
      <p className="mt-4 text-muted">Browsing and drawing work without a wallet.</p>
      <DialogActions>
        <button type="button" className="btn" onClick={() => setShowHelp(false)}>
          Keep browsing
        </button>
        <a className="btn btn-primary" href={LINKS.walletDocs} target="_blank" rel="noreferrer">
          Get the wallet
        </a>
      </DialogActions>
    </Dialog>
  );
}
