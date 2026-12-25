import type { ReactNode } from "react";

/** A labelled form control with an optional hint below it. */
export function Field({ label, hint, optional, children }: {
  label: ReactNode;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex justify-between gap-3 text-sm font-semibold">
        {label}
        {optional && <span className="font-normal text-muted">Optional</span>}
      </span>
      {children}
      {hint && <span className="block text-sm text-muted">{hint}</span>}
    </label>
  );
}
