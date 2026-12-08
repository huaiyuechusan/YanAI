"use client";

import { LoaderCircle, MessageSquarePlus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getImageConversationStats, type ImageConversation } from "@/store/image-conversations";

type ImageSidebarProps = {
  conversations: ImageConversation[];
  isLoadingHistory: boolean;
  selectedConversationId: string | null;
  onCreateDraft: () => void;
  onClearHistory: () => void | Promise<void>;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void | Promise<void>;
  formatConversationTime: (value: string) => string;
  hideActionButtons?: boolean;
};

export function ImageSidebar({
  conversations,
  isLoadingHistory,
  selectedConversationId,
  onCreateDraft,
  onClearHistory,
  onSelectConversation,
  onDeleteConversation,
  formatConversationTime,
  hideActionButtons = false,
}: ImageSidebarProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {!hideActionButtons && (
        <div className="flex items-center gap-2">
          <Button className="h-9 flex-1" onClick={onCreateDraft}>
            <MessageSquarePlus className="size-4" />
            新建对话
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => void onClearHistory()}
            disabled={conversations.length === 0}
            aria-label="清空历史记录"
            title="清空历史记录"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {isLoadingHistory ? (
          <div className="flex items-center gap-2 px-2 py-4 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin text-foreground" />
            正在读取会话记录
          </div>
        ) : conversations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center text-xs leading-6 text-muted-foreground">
            还没有创作记录
            <br />
            在底部输入提示词即可开始
          </div>
        ) : (
          conversations.map((conversation) => {
            const active = conversation.id === selectedConversationId;
            const stats = getImageConversationStats(conversation);
            return (
              <div
                key={conversation.id}
                className={cn(
                  "group relative w-full rounded-xl border px-3 py-2.5 text-left transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-transparent text-foreground hover:border-border hover:bg-secondary/75",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectConversation(conversation.id)}
                  className="block w-full cursor-pointer pr-7 text-left outline-none focus-visible:underline"
                >
                  <div className="truncate text-[13px] font-medium">{conversation.title}</div>
                  <div
                    className={cn(
                      "mt-1 text-[11px] tabular-nums",
                      active ? "text-white/70" : "text-muted-foreground",
                    )}
                  >
                    {conversation.turns.length} 轮 · {formatConversationTime(conversation.updatedAt)}
                  </div>
                  {stats.running > 0 || stats.queued > 0 ? (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                      {stats.running > 0 ? (
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 tabular-nums",
                            active ? "bg-white/15 text-white" : "bg-[#feece8] text-[#b42d19]",
                          )}
                        >
                          绘制中 {stats.running}
                        </span>
                      ) : null}
                      {stats.queued > 0 ? (
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 tabular-nums",
                            active ? "bg-white/15 text-white/90" : "bg-[#fef4e4] text-[#9a5a08]",
                          )}
                        >
                          排队 {stats.queued}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteConversation(conversation.id)}
                  className={cn(
                    "absolute top-2.5 right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-lg opacity-70 transition-opacity outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary/35 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                    active
                      ? "text-white/75 hover:bg-white/15 hover:text-white"
                      : "text-muted-foreground hover:bg-[#feece8] hover:text-[#b42d19]",
                  )}
                  aria-label={`删除会话 ${conversation.title}`}
                  title="删除会话"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
