import type { ReactNode } from "react";

/** Short labelled values in one row that wraps. */
export function Facts({ facts }: { facts: [label: string, value: ReactNode][] }) {
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-4">
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="flex min-h-8 min-w-0 items-center font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
