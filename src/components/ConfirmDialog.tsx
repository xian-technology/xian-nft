import { Dialog, DialogActions } from "./Dialog";
import { SnekLoader } from "./Snek";

/** Asks before something that cannot be undone. */
export function ConfirmDialog({ title, description, action, busy, onConfirm, onClose }: {
  title: string;
  description: string;
  action: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={title} description={description} busy={busy} onClose={onClose}>
      <DialogActions>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {busy && <SnekLoader />} {action}
        </button>
      </DialogActions>
    </Dialog>
  );
}
