import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

/** Something the visitor should know before they go on. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-l-4 border-caution bg-base-200 px-4 py-3 text-[0.9375rem]">
      <AlertTriangle size={18} className="shrink-0 text-caution" />
      <p className="min-w-0 flex-1 basis-60">{children}</p>
      {action}
    </div>
  );
}
