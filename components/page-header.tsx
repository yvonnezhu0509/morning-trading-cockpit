"use client";

import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex min-h-32 flex-col justify-center gap-5 border-b border-slate-200 bg-white px-5 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-sm leading-6 text-slate-500 sm:text-[15px]">{description}</p>
        ) : null}
      </div>

      {action}
    </header>
  );
}
