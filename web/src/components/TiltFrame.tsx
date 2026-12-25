import type { ReactNode } from "react";

/** Square art frame that tilts towards the pointer (daisyUI hover-3d). */
export function TiltFrame({ children }: { children: ReactNode }) {
  return (
    <div className="hover-3d w-full">
      <div className="notch relative aspect-square w-full bg-base-200">{children}</div>
      {/* hover-3d reads the pointer position from these eight zones. */}
      <div /><div /><div /><div /><div /><div /><div /><div />
    </div>
  );
}
