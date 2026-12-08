"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Megaphone } from "lucide-react";

import { MarkdownContent } from "@/components/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAnnouncementStore } from "@/store/announcement";

export function formatAnnouncementTime(value?: string): string {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (num: number) => String(num).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AnnouncementDialog({
  open,
  onOpenChange,
  title,
  content,
  updatedAt,
  previewMode = false,
  onConfirmClose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  content: string;
  updatedAt?: string;
  previewMode?: boolean;
  onConfirmClose?: (rememberDismiss: boolean) => void;
}) {
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const formattedTime = formatAnnouncementTime(updatedAt);
  const resolvedTitle = title.trim() || "系统公告";

  const handleClose = (remember: boolean) => {
    setDontShowAgain(true);
    if (onConfirmClose) {
      onConfirmClose(remember);
    } else {
      onOpenChange(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleClose(previewMode ? false : dontShowAgain);
        } else {
          onOpenChange(true);
        }
      }}
    >
      <DialogContent className="flex max-h-[85dvh] w-[min(92vw,600px)] flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border/80 px-6 py-5 pr-12">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="relative mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-secondary/75 text-foreground"
            >
              <Megaphone className="size-4" />
              <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[#d9462f] ring-2 ring-card" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="break-words text-lg font-semibold tracking-tight text-foreground">
                  {resolvedTitle}
                </DialogTitle>
                {previewMode ? <Badge variant="outline">预览效果</Badge> : null}
              </div>
              <DialogDescription className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                <span>平台公告通知</span>
                {formattedTime ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">更新于 {formattedTime}</span>
                  </>
                ) : null}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {content.trim() ? (
            <MarkdownContent content={content} />
          ) : (
            <p className="text-sm text-muted-foreground">暂无公告正文内容。</p>
          )}
        </div>

        <DialogFooter className="shrink-0 flex-col gap-3 border-t border-border/80 bg-secondary/25 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          {previewMode ? (
            <span className="text-xs text-muted-foreground">未登录访客与已登录用户在进站时都会看到此弹窗</span>
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none hover:text-foreground">
              <Checkbox
                checked={dontShowAgain}
                onCheckedChange={(checked) => setDontShowAgain(Boolean(checked))}
              />
              <span>本次公告不再自动弹出</span>
            </label>
          )}
          <Button
            type="button"
            className="h-9 px-5"
            onClick={() => handleClose(previewMode ? false : dontShowAgain)}
          >
            {previewMode ? "关闭预览" : "我知道了"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SystemAnnouncementGate() {
  const pathname = usePathname() || "/";
  const announcement = useAnnouncementStore((state) => state.announcement);
  const isOpen = useAnnouncementStore((state) => state.isOpen);
  const loadAnnouncement = useAnnouncementStore((state) => state.loadAnnouncement);
  const syncRouteAutoOpen = useAnnouncementStore((state) => state.syncRouteAutoOpen);
  const closeDialog = useAnnouncementStore((state) => state.closeDialog);
  const openDialog = useAnnouncementStore((state) => state.openDialog);

  useEffect(() => {
    void loadAnnouncement({ pathname });
  }, [loadAnnouncement, pathname]);

  useEffect(() => {
    syncRouteAutoOpen(pathname);
  }, [pathname, syncRouteAutoOpen]);

  useEffect(() => {
    const handleUpdated = () => {
      void loadAnnouncement({ force: true, pathname });
    };
    window.addEventListener("yanai:announcement-updated", handleUpdated);
    return () => {
      window.removeEventListener("yanai:announcement-updated", handleUpdated);
    };
  }, [loadAnnouncement, pathname]);

  if (!announcement || !announcement.enabled || !announcement.content.trim()) {
    return null;
  }

  return (
    <AnnouncementDialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          openDialog();
        } else {
          closeDialog(true);
        }
      }}
      title={announcement.title}
      content={announcement.content}
      updatedAt={announcement.updated_at}
      onConfirmClose={(rememberDismiss) => closeDialog(rememberDismiss)}
    />
  );
}

export function PublicAnnouncementLinkButton() {
  const announcement = useAnnouncementStore((state) => state.announcement);
  const openDialog = useAnnouncementStore((state) => state.openDialog);

  if (!announcement || !announcement.enabled || !announcement.content.trim()) {
    return null;
  }

  return (
    <div className="flex justify-center pt-1">
      <button
        type="button"
        onClick={openDialog}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-secondary/45 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-[var(--yan-border-strong)] hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
      >
        <Megaphone className="size-3.5 text-foreground" />
        <span>查看系统公告</span>
      </button>
    </div>
  );
}
