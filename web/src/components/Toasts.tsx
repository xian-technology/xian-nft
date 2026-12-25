import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, CircleAlert, Info, X } from "lucide-react";
import { useToasts, type ToastKind } from "../hooks/useToasts";
import { SnekLoader } from "./Snek";

const ICONS: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 size={20} className="text-snek" />,
  error: <CircleAlert size={20} className="text-danger" />,
  warning: <AlertTriangle size={20} className="text-caution" />,
  info: <Info size={20} />,
  pending: <SnekLoader className="size-5" />
};

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  const list = useRef<HTMLDivElement>(null);

  // Whatever opened last covers the rest, so a new message goes above an open dialog.
  useEffect(() => {
    list.current?.hidePopover();
    if (toasts.length > 0) list.current?.showPopover();
  }, [toasts]);

  return (
    <div
      ref={list}
      popover="manual"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-auto bottom-20 flex w-auto flex-col gap-2 overflow-visible bg-transparent text-inherit md:right-6 md:bottom-6 md:left-auto md:w-90"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="panel rise pointer-events-auto flex gap-3 p-3 pl-4 shadow-xl shadow-black/10">
          <span className="mt-2">{ICONS[toast.kind]}</span>
          <div className="min-w-0 flex-1 self-center">
            <p className="font-semibold">{toast.title}</p>
            {toast.message && <p className="text-sm wrap-anywhere text-muted">{toast.message}</p>}
          </div>
          <button type="button" className="btn-icon size-9" onClick={() => dismiss(toast.id)} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
