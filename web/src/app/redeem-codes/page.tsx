"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Copy, Download, Gift, LoaderCircle, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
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
import { createRedeemCodes, deleteRedeemCodes, fetchRedeemCodes, updateRedeemCode, type RedeemCode } from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

function downloadRedeemCodes(codes: RedeemCode[]) {
  const content = `${codes.map((item) => item.code).join("\n")}\n`;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `redeem-codes-${Date.now()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function RedeemCodesContent() {
  const [items, setItems] = useState<RedeemCode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<RedeemCode[] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [form, setForm] = useState({ quota: "10", count: "10", max_uses: "1", expires_at: "", note: "" });
  const selectedCodes = items.filter((item) => selectedIds.includes(item.id));
  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id));
  const deleteCount = deleteTarget?.length ?? 0;
  const deleteDescription =
    deleteCount === 1
      ? `确认删除兑换码「${deleteTarget?.[0]?.code}」吗？删除后无法再使用。`
      : `确认删除选中的 ${deleteCount} 个兑换码吗？删除后无法再使用。`;

  const load = async () => {
    setIsLoading(true);
    try {
      const data = await fetchRedeemCodes();
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载兑换码失败");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async () => {
    try {
      const data = await createRedeemCodes({
        quota: Number(form.quota || 1),
        count: Number(form.count || 1),
        max_uses: Number(form.max_uses || 1),
        expires_at: form.expires_at || undefined,
        note: form.note,
      });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      await navigator.clipboard.writeText(data.created.map((item) => item.code).join("\n"));
      toast.success(`已生成 ${data.created.length} 个兑换码，并复制到剪贴板`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "生成兑换码失败");
    }
  };

  const handleToggle = async (item: RedeemCode) => {
    try {
      const data = await updateRedeemCode(item.id, { status: item.status === "enabled" ? "disabled" : "enabled" });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((row) => row.id === id)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "更新兑换码失败");
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds((current) => Array.from(new Set([...current, ...items.map((item) => item.id)])));
      return;
    }
    setSelectedIds([]);
  };

  const openDeleteCodes = (codes: RedeemCode[]) => {
    if (codes.length === 0) {
      toast.error("请先选择要删除的兑换码");
      return;
    }
    setDeleteTarget(codes);
  };

  const handleExportCodes = () => {
    if (selectedCodes.length === 0) {
      toast.error("请先选择要导出的兑换码");
      return;
    }
    downloadRedeemCodes(selectedCodes);
    toast.success(`已导出 ${selectedCodes.length} 个兑换码`);
  };

  const handleDeleteCodes = async () => {
    if (!deleteTarget || deleteTarget.length === 0) return;
    setIsDeleting(true);
    try {
      const data = await deleteRedeemCodes(deleteTarget.map((item) => item.id));
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      setDeleteTarget(null);
      toast.success(`已删除 ${data.removed} 个兑换码`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除兑换码失败");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">兑换码管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">批量签发、停用与导出个人用户额度兑换码</p>
        </div>
        <Button variant="outline" className="h-10" onClick={() => void load()}>
          <RefreshCw className="size-4" />
          刷新
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Plus className="size-4 text-primary" />
            批量生成兑换码
          </div>
          <div className="grid items-end gap-3 md:grid-cols-[110px_110px_110px_180px_minmax(0,1fr)_auto]">
            <label className="space-y-1.5 text-xs font-medium text-foreground">
              <span>单码额度</span>
              <Input aria-label="单码额度" type="number" value={form.quota} onChange={(event) => setForm((current) => ({ ...current, quota: event.target.value }))} placeholder="额度" className="tabular-nums" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-foreground">
              <span>生成数量</span>
              <Input aria-label="生成数量" type="number" value={form.count} onChange={(event) => setForm((current) => ({ ...current, count: event.target.value }))} placeholder="数量" className="tabular-nums" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-foreground">
              <span>可用次数</span>
              <Input aria-label="可用次数" type="number" value={form.max_uses} onChange={(event) => setForm((current) => ({ ...current, max_uses: event.target.value }))} placeholder="次数" className="tabular-nums" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-foreground">
              <span>过期时间</span>
              <Input aria-label="过期时间" value={form.expires_at} onChange={(event) => setForm((current) => ({ ...current, expires_at: event.target.value }))} placeholder="可空" />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-foreground">
              <span>备注</span>
              <Input aria-label="备注" value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder="活动批次或用途说明" />
            </label>
            <Button className="h-10" onClick={() => void handleCreate()}>
              生成
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                aria-label="选择全部兑换码"
              />
              选择全部
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleExportCodes}
              disabled={selectedCodes.length === 0}
            >
              <Download className="size-3.5" />
              导出所选
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
              onClick={() => openDeleteCodes(selectedCodes)}
              disabled={selectedCodes.length === 0 || isDeleting}
            >
              {isDeleting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              删除所选
            </Button>
            {selectedCodes.length > 0 ? (
              <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-medium tabular-nums text-accent-foreground">
                已选择 {selectedCodes.length} 项
              </span>
            ) : null}
          </div>
          {isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <LoaderCircle className="size-5 animate-spin text-primary" />
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-muted-foreground">暂无兑换码</div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[860px]">
                <div className="grid grid-cols-[44px_minmax(220px,1.5fr)_90px_100px_90px_160px_130px] items-center gap-3 border-b border-border bg-secondary/55 px-5 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                    aria-label="表头全选兑换码"
                  />
                  <span>兑换码 / 备注</span>
                  <span>额度</span>
                  <span>使用次数</span>
                  <span>状态</span>
                  <span>过期时间</span>
                  <span>操作</span>
                </div>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[44px_minmax(220px,1.5fr)_90px_100px_90px_160px_130px] items-center gap-3 border-b border-border/70 px-5 py-3.5 text-sm transition-colors last:border-0 hover:bg-secondary/35"
                  >
                    <Checkbox
                      checked={selectedIds.includes(item.id)}
                      onCheckedChange={(checked) => {
                        setSelectedIds((current) =>
                          checked
                            ? Array.from(new Set([...current, item.id]))
                            : current.filter((id) => id !== item.id),
                        );
                      }}
                      aria-label={`选择兑换码 ${item.code}`}
                    />
                    <div className="flex min-w-0 items-center gap-2.5 pr-3">
                      <Gift className="size-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="truncate font-mono text-xs font-semibold text-foreground">{item.code}</div>
                        <div className="truncate text-xs text-muted-foreground">{item.note || "无备注"}</div>
                      </div>
                    </div>
                    <div className="font-semibold tabular-nums text-primary">{item.quota} 点</div>
                    <div className="tabular-nums text-muted-foreground">{item.used_count}/{item.max_uses}</div>
                    <div>
                      <Badge variant={item.status === "enabled" ? "success" : "secondary"}>
                        {item.status === "enabled" ? "启用" : "停用"}
                      </Badge>
                    </div>
                    <div className="text-xs tabular-nums text-muted-foreground">{item.expires_at || "永不过期"}</div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => void handleToggle(item)}>
                        {item.status === "enabled" ? "停用" : "启用"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-foreground"
                        aria-label={`复制兑换码 ${item.code}`}
                        title="复制兑换码"
                        onClick={() => {
                          void navigator.clipboard.writeText(item.code);
                          toast.success("兑换码已复制");
                        }}
                      >
                        <Copy className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-[#feece8] text-[#b42d19]">
              <AlertTriangle className="size-4" />
            </div>
            <DialogTitle>{deleteCount === 1 ? "删除兑换码" : "批量删除兑换码"}</DialogTitle>
            <DialogDescription>{deleteDescription}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => void handleDeleteCodes()} disabled={isDeleting}>
              {isDeleting ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default function RedeemCodesPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);
  if (isCheckingAuth || !session) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  return <RedeemCodesContent />;
}
