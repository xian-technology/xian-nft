import type { ReactNode } from "react";

export function PageHeader({ title, description, children }: {
  title: string;
  description?: string;
  /** Actions beside the title. */
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-10 pb-8 md:pt-14">
      <div className="flex-1 basis-60 space-y-2">
        <h1 className="text-4xl md:text-5xl">{title}</h1>
        {description && <p className="max-w-2xl text-lg text-muted">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
