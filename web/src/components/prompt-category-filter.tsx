"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

export const UNCATEGORIZED_CATEGORY = "未分类";

const MAJOR_CATEGORY_PRIORITY = ["生活", "内置快捷"];

const SUB_CATEGORY_PRIORITY: Record<string, string[]> = {
  生活: [
    "美颜",
    "美图",
    "照片修复",
    "写真风格",
    "滤镜",
    "形象建议",
    "穿搭",
    "风格化",
    "头像",
  ],
};

const LIFE_BEAUTY_SUB_PATTERN = /(美颜|美图|修图|精修|写真|人像|美妆|滤镜|穿搭|发型|形象|头像|风格)/;

function compareMajorCategory(a: string, b: string): number {
  if (a === UNCATEGORIZED_CATEGORY && b !== UNCATEGORIZED_CATEGORY) return 1;
  if (b === UNCATEGORIZED_CATEGORY && a !== UNCATEGORIZED_CATEGORY) return -1;
  const aRank = MAJOR_CATEGORY_PRIORITY.indexOf(a);
  const bRank = MAJOR_CATEGORY_PRIORITY.indexOf(b);
  if (aRank !== -1 || bRank !== -1) {
    if (aRank === -1) return 1;
    if (bRank === -1) return -1;
    return aRank - bRank;
  }
  return a.localeCompare(b, "zh-CN");
}

function compareSubCategory(majorCategory: string, a: string, b: string): number {
  const priorityList = SUB_CATEGORY_PRIORITY[majorCategory];
  if (priorityList) {
    const aRank = priorityList.indexOf(a);
    const bRank = priorityList.indexOf(b);
    if (aRank !== -1 || bRank !== -1) {
      if (aRank === -1) return 1;
      if (bRank === -1) return -1;
      return aRank - bRank;
    }
  }
  if (majorCategory === "生活") {
    const aBeauty = LIFE_BEAUTY_SUB_PATTERN.test(a);
    const bBeauty = LIFE_BEAUTY_SUB_PATTERN.test(b);
    if (aBeauty && !bBeauty) return -1;
    if (!aBeauty && bBeauty) return 1;
  }
  return a.localeCompare(b, "zh-CN");
}

export type PromptCategorySelection = {
  category: string | null;
  subCategory: string | null;
};

export const ALL_PROMPT_CATEGORY: PromptCategorySelection = {
  category: null,
  subCategory: null,
};

export type PromptSubCategoryGroup = {
  name: string;
  count: number;
};

export type PromptCategoryGroup = {
  category: string;
  total: number;
  subCategories: PromptSubCategoryGroup[];
};

export type PromptCategorizable = {
  category?: string | null;
  sub_category?: string | null;
};

export function normalizePromptCategory(category?: string | null): string {
  return (category || "").trim() || UNCATEGORIZED_CATEGORY;
}

export function normalizePromptSubCategory(subCategory?: string | null): string {
  return (subCategory || "").trim();
}

export function formatPromptCategoryLabel(item: PromptCategorizable): string {
  const category = (item.category || "").trim();
  const subCategory = (item.sub_category || "").trim();
  return [category, subCategory].filter(Boolean).join(" / ") || UNCATEGORIZED_CATEGORY;
}

export function buildPromptCategoryGroups(items: PromptCategorizable[]): PromptCategoryGroup[] {
  const groupMap = new Map<string, { total: number; subMap: Map<string, number> }>();

  for (const item of items) {
    const category = normalizePromptCategory(item.category);
    const subCategory = normalizePromptSubCategory(item.sub_category);
    let entry = groupMap.get(category);
    if (!entry) {
      entry = { total: 0, subMap: new Map<string, number>() };
      groupMap.set(category, entry);
    }
    entry.total += 1;
    if (subCategory) {
      entry.subMap.set(subCategory, (entry.subMap.get(subCategory) || 0) + 1);
    }
  }

  return Array.from(groupMap.entries())
    .sort(([a], [b]) => compareMajorCategory(a, b))
    .map(([category, entry]) => ({
      category,
      total: entry.total,
      subCategories: Array.from(entry.subMap.entries())
        .sort(([a], [b]) => compareSubCategory(category, a, b))
        .map(([name, count]) => ({ name, count })),
    }));
}

export function matchesPromptCategorySelection(
  item: PromptCategorizable,
  selection: PromptCategorySelection,
): boolean {
  if (!selection.category) {
    return true;
  }
  const itemCategory = normalizePromptCategory(item.category);
  if (itemCategory !== selection.category) {
    return false;
  }
  if (!selection.subCategory) {
    return true;
  }
  return normalizePromptSubCategory(item.sub_category) === selection.subCategory;
}

export function isPromptCategorySelectionValid(
  groups: PromptCategoryGroup[],
  selection: PromptCategorySelection,
): boolean {
  if (!selection.category) {
    return true;
  }
  const group = groups.find((entry) => entry.category === selection.category);
  if (!group) {
    return false;
  }
  if (!selection.subCategory) {
    return true;
  }
  return group.subCategories.some((sub) => sub.name === selection.subCategory);
}

type PromptCategoryFilterProps = {
  groups: PromptCategoryGroup[];
  totalCount: number;
  value: PromptCategorySelection;
  onChange: (next: PromptCategorySelection) => void;
  compact?: boolean;
  rightSlot?: ReactNode;
  className?: string;
};

export function PromptCategoryFilter({
  groups,
  totalCount,
  value,
  onChange,
  compact = false,
  rightSlot,
  className,
}: PromptCategoryFilterProps) {
  const isAllActive = !value.category;
  const activeSelectionText = value.category
    ? value.subCategory
      ? `${value.category} / ${value.subCategory}`
      : value.category
    : null;

  const handleSelectMajor = (category: string) => {
    if (value.category === category && !value.subCategory) {
      onChange(ALL_PROMPT_CATEGORY);
      return;
    }
    onChange({ category, subCategory: null });
  };

  const handleSelectSub = (category: string, subCategory: string) => {
    if (value.category === category && value.subCategory === subCategory) {
      onChange({ category, subCategory: null });
      return;
    }
    onChange({ category, subCategory });
  };

  return (
    <div
      role="region"
      aria-label="提示词分类筛选"
      className={cn("flex flex-col", className)}
    >
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2",
          groups.length > 0 && (compact ? "pb-2" : "pb-2.5"),
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button
            type="button"
            aria-pressed={isAllActive}
            onClick={() => onChange(ALL_PROMPT_CATEGORY)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35 sm:w-[116px] sm:justify-between",
              compact ? "h-7" : "h-8 sm:h-7",
              isAllActive
                ? "border-[var(--yan-ink)] bg-[var(--yan-ink)] text-white"
                : "border-border bg-secondary/75 text-foreground hover:border-[var(--yan-border-strong)] hover:bg-secondary",
            )}
          >
            <span className="truncate">全部分类</span>
            <span
              className={cn(
                "shrink-0 font-mono text-[11px] font-medium tabular-nums",
                isAllActive ? "text-white/80" : "text-muted-foreground",
              )}
            >
              {totalCount}
            </span>
          </button>

          {activeSelectionText ? (
            <button
              type="button"
              onClick={() => onChange(ALL_PROMPT_CATEGORY)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-card px-2 text-xs text-muted-foreground transition-colors outline-none hover:border-[var(--yan-border-strong)] hover:bg-secondary/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/35",
                compact ? "h-7" : "h-8 sm:h-7",
              )}
              title="点击清除分类筛选"
            >
              <span className="max-w-[200px] truncate">{activeSelectionText}</span>
              <X className="size-3 shrink-0" />
            </button>
          ) : null}
        </div>

        {rightSlot ? <div className="flex flex-wrap items-center gap-2">{rightSlot}</div> : null}
      </div>

      {groups.length > 0 ? (
        <div
          className={cn(
            "divide-y divide-border/60 border-t border-border/70",
            compact && "max-h-[248px] overflow-y-auto pr-1",
          )}
        >
          {groups.map((group) => {
            const isMajorDirectActive = value.category === group.category && !value.subCategory;
            const isMajorBranchActive = value.category === group.category && Boolean(value.subCategory);

            return (
              <div
                key={group.category}
                className={cn(
                  "flex flex-col gap-1.5 sm:grid sm:grid-cols-[116px_minmax(0,1fr)] sm:items-start sm:gap-x-3 sm:gap-y-0",
                  compact ? "py-1.5 last:pb-0" : "py-2 last:pb-0",
                )}
              >
                <div className="flex items-center">
                  <button
                    type="button"
                    aria-pressed={isMajorDirectActive}
                    onClick={() => handleSelectMajor(group.category)}
                    title={`筛选「${group.category}」大类（共 ${group.total} 条）`}
                    className={cn(
                      "inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35 sm:w-full sm:justify-between",
                      compact ? "h-7" : "h-8 sm:h-7",
                      isMajorDirectActive
                        ? "border-[var(--yan-ink)] bg-[var(--yan-ink)] text-white"
                        : isMajorBranchActive
                          ? "border-foreground/35 bg-secondary text-foreground hover:border-foreground/50"
                          : "border-border/90 bg-secondary/70 text-foreground hover:border-[var(--yan-border-strong)] hover:bg-secondary",
                    )}
                  >
                    <span className="truncate">{group.category}</span>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-[11px] font-medium tabular-nums",
                        isMajorDirectActive ? "text-white/80" : "text-muted-foreground",
                      )}
                    >
                      {group.total}
                    </span>
                  </button>
                </div>

                {group.subCategories.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pl-1 sm:pl-0">
                    {group.subCategories.map((sub) => {
                      const isSubActive =
                        value.category === group.category && value.subCategory === sub.name;
                      return (
                        <button
                          key={sub.name}
                          type="button"
                          aria-pressed={isSubActive}
                          onClick={() => handleSelectSub(group.category, sub.name)}
                          title={`${group.category} / ${sub.name}（${sub.count} 条）`}
                          className={cn(
                            "inline-flex max-w-[200px] cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                            compact ? "h-7" : "h-8 sm:h-7",
                            isSubActive
                              ? "border-[var(--yan-ink)] bg-[var(--yan-ink)] font-medium text-white"
                              : "border-border/80 bg-card font-normal text-muted-foreground hover:border-[var(--yan-border-strong)] hover:bg-secondary/65 hover:text-foreground",
                          )}
                        >
                          <span className="truncate">{sub.name}</span>
                          <span
                            className={cn(
                              "shrink-0 font-mono text-[11px] tabular-nums",
                              isSubActive ? "text-white/80" : "text-muted-foreground",
                            )}
                          >
                            {sub.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
