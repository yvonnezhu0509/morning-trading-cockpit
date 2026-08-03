import { Construction } from "lucide-react";
import { PageHeader } from "@/components/page-header";

type PlaceholderPageProps = {
  title: string;
};

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <>
      <PageHeader title={title} />
      <div className="p-5 sm:p-8 lg:p-10">
        <section className="flex min-h-64 items-center rounded-2xl border border-slate-200 bg-white p-7 sm:p-10">
          <div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Construction aria-hidden="true" className="size-5" strokeWidth={1.8} />
            </div>
            <h2 className="mt-6 text-lg font-semibold text-slate-950">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">该模块将在后续步骤中完成。</p>
          </div>
        </section>
      </div>
    </>
  );
}
