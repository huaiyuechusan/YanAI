"use client";

import { Eye, LoaderCircle, Megaphone, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MarkdownContent } from "@/components/markdown-content";
import { AnnouncementDialog, formatAnnouncementTime } from "@/components/system-announcement-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { useSettingsStore } from "../store";

const MAX_TITLE_LENGTH = 120;
const MAX_CONTENT_LENGTH = 20000;

type EditorViewMode = "split" | "edit" | "preview";

type AnnouncementDraft = {
  enabled: boolean;
  title: string;
  content: string;
};

export function AnnouncementCard() {
  const config = useSettingsStore((state) => state.config);
  const isLoadingConfig = useSettingsStore((state) => state.isLoadingConfig);
  const isSavingAnnouncement = useSettingsStore((state) => state.isSavingAnnouncement);
  const saveAnnouncement = useSettingsStore((state) => state.saveAnnouncement);

  const [draft, setDraft] = useState<AnnouncementDraft | null>(null);
  const [viewMode, setViewMode] = useState<EditorViewMode>("split");
  const [previewOpen, setPreviewOpen] = useState(false);

  const savedEnabled = Boolean(config?.system_announcement_enabled);
  const savedTitle = String(config?.system_announcement_title ?? "");
  const savedContent = String(config?.system_announcement_content ?? "");
  const updatedAt = String(config?.system_announcement_updated_at ?? "");

  const enabled = draft ? draft.enabled : savedEnabled;
  const title = draft ? draft.title : savedTitle || "系统公告";
  const content = draft ? draft.content : savedContent;

  const updateDraft = (patch: Partial<AnnouncementDraft>) => {
    setDraft((prev) => ({
      enabled: prev ? prev.enabled : savedEnabled,
      title: prev ? prev.title : savedTitle || "系统公告",
      content: prev ? prev.content : savedContent,
      ...patch,
    }));
  };

  const isDirty =
    enabled !== savedEnabled ||
    title.trim() !== (savedTitle || "系统公告").trim() ||
    content !== savedContent;

  const formattedUpdatedAt = formatAnnouncementTime(updatedAt);

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      toast.error(`公告标题不能超过 ${MAX_TITLE_LENGTH} 个字符`);
      return;
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      toast.error(`公告内容不能超过 ${MAX_CONTENT_LENGTH} 个字符`);
      return;
    }
    if (enabled && !content.trim()) {
      toast.error("开启系统公告前请先填写公告内容");
      return;
    }
    const ok = await saveAnnouncement({
      system_announcement_enabled: enabled,
      system_announcement_title: trimmedTitle || "系统公告",
      system_announcement_content: content,
    });
    if (ok) {
      setDraft(null);
    }
  };

  if (isLoadingConfig) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-10">
          <LoaderCircle className="size-5 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Megaphone className="size-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">系统公告</h2>
                <Badge variant={savedEnabled && savedContent.trim() ? "success" : "secondary"}>
                  {savedEnabled && savedContent.trim() ? "展示中" : "未开启"}
                </Badge>
                {isDirty ? <Badge variant="warning">未保存</Badge> : null}
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                开启后，访问登录页、注册页或已登录进入工作台时自动弹窗展示；支持 Markdown 语法，对未登录访客可见。修改内容保存后将向用户重新弹出。
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewOpen(true)}
                disabled={!content.trim()}
              >
                <Eye className="size-3.5" />
                预览弹窗
              </Button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-secondary/30 px-4 py-3 text-sm text-foreground">
              <Checkbox
                checked={enabled}
                onCheckedChange={(checked) => updateDraft({ enabled: Boolean(checked) })}
              />
              <span className="font-medium">启用进站公告弹窗</span>
            </label>

            <div className="space-y-1.5">
              <label htmlFor="system-announcement-title" className="text-sm font-medium text-foreground">
                公告标题
              </label>
              <Input
                id="system-announcement-title"
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(event) => updateDraft({ title: event.target.value })}
                placeholder="系统公告"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <label htmlFor="system-announcement-content" className="text-sm font-medium text-foreground">
                  公告内容（Markdown）
                </label>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {content.length} / {MAX_CONTENT_LENGTH}
                </span>
              </div>
              <div
                role="tablist"
                aria-label="公告编辑器视图"
                className="inline-flex w-fit items-center rounded-lg border border-border bg-secondary/45 p-0.5 text-xs"
              >
                {(
                  [
                    { id: "split", label: "分栏" },
                    { id: "edit", label: "编辑" },
                    { id: "preview", label: "预览" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === tab.id}
                    onClick={() => setViewMode(tab.id)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors",
                      viewMode === tab.id
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={cn(
                "grid gap-3",
                viewMode === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1",
              )}
            >
              {viewMode !== "preview" ? (
                <Textarea
                  id="system-announcement-content"
                  value={content}
                  maxLength={MAX_CONTENT_LENGTH}
                  onChange={(event) => updateDraft({ content: event.target.value })}
                  placeholder={"支持 Markdown 语法，例如：\n\n## 服务更新通知\n- 新增 **画图模型** 与高清导出\n- 如有问题请联系 [管理员](mailto:admin@example.com)\n\n> 提示：请妥善保存您的账号凭证。"}
                  className="min-h-52 resize-y font-mono text-xs leading-6"
                />
              ) : null}

              {viewMode !== "edit" ? (
                <div className="min-h-52 max-h-96 overflow-y-auto rounded-lg border border-border bg-background/60 p-4">
                  {content.trim() ? (
                    <MarkdownContent content={content} />
                  ) : (
                    <div className="flex h-full min-h-40 items-center justify-center text-xs text-muted-foreground">
                      在左侧输入 Markdown 内容后，这里会实时展示排版效果
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <p className="text-xs text-muted-foreground">
              支持标题、加粗/斜体、无序/有序/任务列表、引用、表格、代码块、图片与安全链接（原始 HTML 标签会自动转义以防止 XSS）。
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              {formattedUpdatedAt ? (
                <span className="font-mono tabular-nums">最近更新：{formattedUpdatedAt}</span>
              ) : (
                <span>尚未发布过系统公告</span>
              )}
            </div>
            <Button
              type="button"
              className="h-10 px-5"
              onClick={() => void handleSave()}
              disabled={isSavingAnnouncement}
            >
              {isSavingAnnouncement ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
              保存公告
            </Button>
          </div>
        </CardContent>
      </Card>

      <AnnouncementDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={title}
        content={content}
        updatedAt={updatedAt}
        previewMode
      />
    </>
  );
}
