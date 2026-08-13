"use client";

import { NewsScanPanel } from "@/components/news/news-scan-panel";
import { PageHeader } from "@/components/page-header";
import { useTranslation } from "@/hooks/use-translation";

export function NewsPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader title={t("nav.news")} description={t("news.scan.description")} />
      <main className="min-w-0 p-5 sm:p-8 lg:p-10">
        <NewsScanPanel />
      </main>
    </>
  );
}
