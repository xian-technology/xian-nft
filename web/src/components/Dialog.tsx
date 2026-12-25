import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface DialogProps {
  title: string;
  description?: ReactNode;
  /** While a transaction is pending the dialog stays open. */
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Modal dialog. The browser traps focus and restores it when the dialog closes. */
export function Dialog({ title, description, busy = false, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current && !busy && isOnBackdrop(event, ref.current)) onClose();
      }}
    >
      <header className="mb-5 flex items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-2xl">{title}</h2>
          {description && <p className="text-muted">{description}</p>}
        </div>
        <button type="button" className="btn-icon -mt-2 -mr-2" onClick={onClose} disabled={busy} aria-label="Close">
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

function isOnBackdrop({ clientX, clientY }: React.MouseEvent, dialog: HTMLDialogElement): boolean {
  const box = dialog.getBoundingClientRect();
  return clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom;
}

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap justify-end gap-2">{children}</div>;
}
