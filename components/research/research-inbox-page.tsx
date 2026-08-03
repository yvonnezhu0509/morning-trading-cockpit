"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Info, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ResearchItemForm } from "@/components/research/research-item-form";
import { ResearchItemList } from "@/components/research/research-item-list";
import {
  createResearchItem,
  getResearchItemsSnapshot,
  getServerResearchItemsSnapshot,
  parseResearchItemsSnapshot,
  saveResearchItems,
  subscribeToResearchItems,
} from "@/lib/research-items";
import type { ResearchItemInput } from "@/types/research";

export function ResearchInboxPage() {
  const snapshot = useSyncExternalStore(
    subscribeToResearchItems,
    getResearchItemsSnapshot,
    getServerResearchItemsSnapshot,
  );
  const items = useMemo(() => parseResearchItemsSnapshot(snapshot), [snapshot]);
  const [notice, setNotice] = useState<
    { tone: "success" | "error"; message: string } | undefined
  >();

  const focusForm = () => {
    document.getElementById("research-item-title")?.focus();
  };

  const handleSave = (input: ResearchItemInput) => {
    const didSave = saveResearchItems([createResearchItem(input), ...items]);

    setNotice(
      didSave
        ? { tone: "success", message: "观察已保存，并已加入研究输入列表。" }
        : { tone: "error", message: "保存失败。请检查浏览器是否允许本地存储后重试。" },
    );

    return didSave;
  };

  return (
    <>
      <PageHeader
        title="Research Inbox"
        description="记录市场观察、非官方信息和需要 AI 核验的交易假设"
        action={
          <button
            type="button"
            onClick={focusForm}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            添加观察
          </button>
        }
      />

      <div className="space-y-6 p-5 sm:p-8 lg:p-10">
        <section
          aria-label="关于用户输入的说明"
          className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm leading-6 text-teal-900 sm:px-5"
        >
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal-700" strokeWidth={1.8} />
          <p>
            这里保存的是你的输入，不代表事实已经得到验证。后续 AI
            分析必须区分事实、来源陈述、个人观察和推断。
          </p>
        </section>

        {notice ? (
          <div
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm ${
              notice.tone === "success"
                ? "border-teal-200 bg-white text-teal-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {notice.message}
          </div>
        ) : null}

        <ResearchItemForm onSave={handleSave} />
        <ResearchItemList
          items={items}
          onItemsChange={(nextItems) => {
            if (!saveResearchItems(nextItems)) {
              setNotice({
                tone: "error",
                message: "更新失败。请检查浏览器是否允许本地存储后重试。",
              });
            }
          }}
          onAddFirst={focusForm}
        />
      </div>
    </>
  );
}
