"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Copy,
  ImageIcon,
  LoaderCircle,
  Maximize2,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { DateRangeFilter } from "@/components/date-range-filter";
import { ImageLightbox } from "@/components/image-lightbox";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { WebDAVSettingsDialog } from "@/components/webdav-settings-dialog";
import {
  deleteManagedImages,
  fetchImagesWebDAVConfig,
  fetchManagedImages,
  syncImagesToWebDAV,
  updateImagesWebDAVConfig,
  type ImageWebDAVConfig,
  type ImageWebDAVConfigPayload,
  type ManagedImage,
  type ManagedImageDeleteTarget,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

function formatSize(size: number) {
  if (!size) return "-";
  return size > 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(2)} MB` : `${Math.ceil(size / 1024)} KB`;
}

function imageKey(item: ManagedImage | ManagedImageDeleteTarget) {
  return item.record_id || item.id || item.url;
}

function imageDate(item: ManagedImage) {
  return item.date || item.created_at.slice(0, 10) || "未知日期";
}

function toDeleteTarget(item: ManagedImage): ManagedImageDeleteTarget {
  return {
    id: item.id,
    record_id: item.record_id,
    url: item.url,
  };
}

function ImageManagerContent() {
  const [items, setItems] = useState<ManagedImage[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [userId, setUserId] = useState("");
  const [channel, setChannel] = useState("");
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [dimensions, setDimensions] = useState<Record<string, string>>({});
  const [selectedItems, setSelectedItems] = useState<Record<string, ManagedImageDeleteTarget>>({});
  const [deleteTarget, setDeleteTarget] = useState<ManagedImageDeleteTarget[] | null>(null);
  const [webdavConfig, setWebdavConfig] = useState<ImageWebDAVConfig | null>(null);
  const [webdavOpen, setWebdavOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSavingWebDAV, setIsSavingWebDAV] = useState(false);
  const [isSyncingWebDAV, setIsSyncingWebDAV] = useState(false);
  const pageSize = 12;

  const lightboxImages = items.map((item) => ({
    id: item.name,
    src: item.url,
    sizeLabel: formatSize(item.size),
    dimensions: dimensions[item.url],
  }));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  const selectedTargets = useMemo(() => Object.values(selectedItems), [selectedItems]);
  const selectedCount = selectedTargets.length;
  const allCurrentSelected = items.length > 0 && items.every((item) => selectedItems[imageKey(item)]);
  const someCurrentSelected = items.some((item) => selectedItems[imageKey(item)]);
  const dateGroups = useMemo(() => {
    const groups = new Map<string, ManagedImage[]>();
    items.forEach((item) => {
      const date = imageDate(item);
      groups.set(date, [...(groups.get(date) || []), item]);
    });
    return Array.from(groups, ([date, rows]) => ({ date, rows }));
  }, [items]);
  const deleteCount = deleteTarget?.length ?? 0;

  const loadImages = async () => {
    setIsLoading(true);
    try {
      const data = await fetchManagedImages({
        start_date: startDate,
        end_date: endDate,
        user_id: userId.trim(),
        channel: channel.trim(),
        page,
        page_size: pageSize,
      });
      setItems(data.items);
      setTotal(data.pagination.total);
      setSelectedItems((current) => {
        const visibleKeys = new Set(data.items.map(imageKey));
        return Object.fromEntries(Object.entries(current).filter(([key]) => visibleKeys.has(key)));
      });
      if (data.pagination.page !== page) {
        setPage(data.pagination.page);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载图片失败");
    } finally {
      setIsLoading(false);
    }
  };

  const loadWebDAVConfig = async () => {
    try {
      const data = await fetchImagesWebDAVConfig();
      setWebdavConfig(data.webdav);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载 WebDAV 配置失败");
    }
  };

  const saveWebDAVConfig = async (payload: ImageWebDAVConfigPayload) => {
    setIsSavingWebDAV(true);
    try {
      const data = await updateImagesWebDAVConfig(payload);
      setWebdavConfig(data.webdav);
      setWebdavOpen(false);
      toast.success("WebDAV 配置已保存");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存 WebDAV 配置失败");
    } finally {
      setIsSavingWebDAV(false);
    }
  };

  const syncToWebDAV = async () => {
    if (!webdavConfig?.enabled) {
      setWebdavOpen(true);
      toast.error("请先启用 WebDAV 配置");
      return;
    }
    const selectedIds = selectedTargets
      .map((item) => item.record_id || item.id || "")
      .filter((value) => value.trim());
    if (selectedTargets.length > 0 && selectedIds.length === 0) {
      toast.error("选中的图片没有可同步的记录 ID");
      return;
    }
    setIsSyncingWebDAV(true);
    try {
      const data = await syncImagesToWebDAV({
        start_date: startDate,
        end_date: endDate,
        user_id: userId.trim(),
        channel: channel.trim(),
        ids: selectedIds,
      });
      const result = data.result;
      const scopeText = selectedIds.length > 0 ? "所选图片" : "筛选范围";
      toast.success(`${scopeText}已同步 ${result.uploaded} 张，跳过 ${result.skipped} 张，失败 ${result.failed} 张`);
      await loadImages();
      await loadWebDAVConfig();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "同步到 WebDAV 失败");
    } finally {
      setIsSyncingWebDAV(false);
    }
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setUserId("");
    setChannel("");
    setSelectedItems({});
    setPage(1);
  };

  const toggleImage = (item: ManagedImage, checked: boolean) => {
    const key = imageKey(item);
    setSelectedItems((current) => {
      const next = { ...current };
      if (checked) {
        next[key] = toDeleteTarget(item);
      } else {
        delete next[key];
      }
      return next;
    });
  };

  const toggleRows = (rows: ManagedImage[], checked: boolean) => {
    setSelectedItems((current) => {
      const next = { ...current };
      rows.forEach((item) => {
        const key = imageKey(item);
        if (checked) {
          next[key] = toDeleteTarget(item);
        } else {
          delete next[key];
        }
      });
      return next;
    });
  };

  const openDeleteSelected = () => {
    if (selectedTargets.length === 0) {
      toast.error("请先选择要删除的图片");
      return;
    }
    setDeleteTarget(selectedTargets);
  };

  const handleDeleteImages = async () => {
    if (!deleteTarget || deleteTarget.length === 0) return;
    setIsDeleting(true);
    try {
      const data = await deleteManagedImages(deleteTarget);
      const deletedKeys = new Set(deleteTarget.map(imageKey));
      setSelectedItems((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !deletedKeys.has(key))));
      setDeleteTarget(null);
      toast.success(`已删除 ${data.removed} 张图片`);
      await loadImages();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除图片失败");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    void loadImages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, userId, channel, page]);

  useEffect(() => {
    void loadWebDAVConfig();
  }, []);

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">图片管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">按日期、用户与渠道检索全站归档图片，支持批量清理和 WebDAV 同步</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter
            startDate={startDate}
            endDate={endDate}
            onChange={(start, end) => {
              setStartDate(start);
              setEndDate(end);
              setPage(1);
            }}
          />
          <Input
            value={userId}
            onChange={(event) => {
              setUserId(event.target.value);
              setPage(1);
            }}
            placeholder="用户 ID"
            className="w-40"
          />
          <Input
            value={channel}
            onChange={(event) => {
              setChannel(event.target.value);
              setPage(1);
            }}
            placeholder="渠道"
            className="w-36"
          />
          <Button variant="outline" onClick={() => setWebdavOpen(true)} className="h-10">
            <Settings className="size-4" />
            WebDAV
          </Button>
          <Button variant="outline" onClick={() => void syncToWebDAV()} disabled={isSyncingWebDAV} className="h-10">
            {isSyncingWebDAV ? <LoaderCircle className="size-4 animate-spin" /> : <CloudUpload className="size-4" />}
            同步
          </Button>
          <Button variant="outline" onClick={clearFilters} className="h-10">
            清除筛选
          </Button>
          <Button onClick={() => void loadImages()} disabled={isLoading} className="h-10">
            {isLoading ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
            查询
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3 text-sm tabular-nums text-muted-foreground">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <ImageIcon className="size-4 text-primary" />
                共 {total} 张
              </span>
              {selectedCount > 0 ? (
                <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                  已选 {selectedCount} 张
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground">
                <Checkbox
                  checked={allCurrentSelected ? true : someCurrentSelected ? "indeterminate" : false}
                  onCheckedChange={(checked) => toggleRows(items, checked === true)}
                  aria-label="选择本页图片"
                  disabled={items.length === 0 || isLoading}
                />
                本页全选
              </label>
              {selectedCount > 0 ? (
                <Button variant="ghost" size="sm" onClick={() => setSelectedItems({})}>
                  <X className="size-3.5" />
                  清空选择
                </Button>
              ) : null}
              <Button
                variant="destructive"
                size="sm"
                onClick={openDeleteSelected}
                disabled={selectedCount === 0 || isLoading || isDeleting}
              >
                {isDeleting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                删除所选
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void loadImages()} disabled={isLoading}>
                <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
                刷新
              </Button>
            </div>
          </div>
          {isLoading ? (
            <div className="flex h-56 items-center justify-center">
              <LoaderCircle className="size-5 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">没有找到图片</div>
          ) : (
            <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {dateGroups.map((group) => {
                const groupSelected = group.rows.filter((item) => selectedItems[imageKey(item)]).length;
                const allGroupSelected = group.rows.length > 0 && groupSelected === group.rows.length;
                const someGroupSelected = groupSelected > 0 && !allGroupSelected;
                return (
                  <div key={group.date} className="contents">
                    <div className="col-span-full flex items-center justify-between border-b border-border bg-secondary/50 px-4 py-2.5 text-sm">
                      <label className="flex cursor-pointer items-center gap-2">
                        <Checkbox
                          checked={allGroupSelected ? true : someGroupSelected ? "indeterminate" : false}
                          onCheckedChange={(checked) => toggleRows(group.rows, checked === true)}
                          aria-label={`选择 ${group.date} 的图片`}
                        />
                        <CalendarDays className="size-4 text-muted-foreground" />
                        <span className="font-medium tabular-nums text-foreground">{group.date}</span>
                      </label>
                      <span className="text-xs tabular-nums text-muted-foreground">{group.rows.length} 张</span>
                    </div>
                    {group.rows.map((item) => {
                      const key = imageKey(item);
                      const selected = Boolean(selectedItems[key]);
                      return (
                        <div
                          key={key}
                          className={`group relative border-r border-b border-border/70 p-4 transition-colors hover:bg-secondary/40 ${selected ? "bg-accent/55 ring-1 ring-inset ring-primary/30" : ""}`}
                        >
                          <div className="absolute top-6 left-6 z-10 rounded-md border border-border/70 bg-card/95 p-1 shadow-xs">
                            <Checkbox
                              checked={selected}
                              onCheckedChange={(checked) => toggleImage(item, checked === true)}
                              aria-label={`选择图片 ${item.name}`}
                              className="size-4"
                            />
                          </div>
                          <button
                            type="button"
                            className="relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-lg bg-secondary text-left"
                            aria-label={`预览图片 ${item.name}`}
                            onClick={() => {
                              setLightboxIndex(items.findIndex((row) => imageKey(row) === key));
                              setLightboxOpen(true);
                            }}
                          >
                            <img
                              src={item.url}
                              alt={item.name}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                              loading="lazy"
                              onLoad={(event) => {
                                const image = event.currentTarget;
                                setDimensions((current) => ({
                                  ...current,
                                  [item.url]: `${image.naturalWidth} x ${image.naturalHeight}`,
                                }));
                              }}
                            />
                            <span className="absolute right-2 bottom-2 rounded-md bg-black/55 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                              <Maximize2 className="size-4" />
                            </span>
                          </button>
                          <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1 font-medium tabular-nums text-foreground">
                                <CalendarDays className="size-3.5 text-muted-foreground" />
                                {item.created_at}
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  void navigator.clipboard.writeText(item.url);
                                  toast.success("图片地址已复制");
                                }}
                                aria-label="复制图片地址"
                                title="复制图片地址"
                              >
                                <Copy className="size-3.5" />
                              </Button>
                            </div>
                            <div className="flex items-center justify-between gap-2 tabular-nums">
                              <span>{formatSize(item.size)}</span>
                              <span>{dimensions[item.url] || "-"}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate">{item.owner_email || item.owner_name || item.owner_user_id || "系统"}</span>
                              <span className="shrink-0">{item.channel || "-"}</span>
                            </div>
                            {item.webdav_status === "synced" ? <div className="text-emerald-800">WebDAV 已同步</div> : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
          {!isLoading && total > 0 ? (
            <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 text-sm tabular-nums text-muted-foreground">
              <span>
                第 {safePage} / {pageCount} 页，共 {total} 张
              </span>
              <Button variant="outline" size="icon" aria-label="上一页" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button variant="outline" size="icon" aria-label="下一页" disabled={safePage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <ImageLightbox
        images={lightboxImages}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        onIndexChange={setLightboxIndex}
      />
      <WebDAVSettingsDialog
        open={webdavOpen}
        onOpenChange={setWebdavOpen}
        config={webdavConfig}
        isSaving={isSavingWebDAV}
        title="WebDAV 设置"
        description="保存管理员图片到远程目录"
        onSave={saveWebDAVConfig}
      />
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => (!open ? setDeleteTarget(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{deleteCount === 1 ? "删除图片" : "批量删除图片"}</DialogTitle>
            <DialogDescription>确认删除选中的 {deleteCount} 张图片吗？删除后图片文件和管理记录将无法恢复。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => void handleDeleteImages()} disabled={isDeleting}>
              {isDeleting ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default function ImageManagerPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);
  if (isCheckingAuth || !session || session.role !== "admin") {
    return <div className="flex min-h-[40vh] items-center justify-center"><LoaderCircle className="size-5 animate-spin text-primary" /></div>;
  }
  return <ImageManagerContent />;
}
