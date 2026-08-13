import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function TodaySectionHeader({
  id,
  title,
  href,
  actionLabel,
}: {
  id: string;
  title: string;
  href: string;
  actionLabel: string;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
      <h2 id={id} className="text-base font-semibold tracking-[-0.01em] text-slate-950 sm:text-lg">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-50 hover:text-teal-900"
      >
        {actionLabel}
        <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
      </Link>
    </div>
  );
}
