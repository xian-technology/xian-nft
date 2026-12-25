import type { ReactNode } from "react";
import { Logo } from "./Logo";

interface EmptyStateProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

export function EmptyState({ title, description, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="opacity-30 grayscale">
        <Logo size={40} />
      </span>
      <h2 className="text-xl">{title}</h2>
      {description && <p className="max-w-md text-muted">{description}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
