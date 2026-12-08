"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Coins, Copy, LoaderCircle, Plus, RefreshCw, Search, Trash2, UserCheck, Users } from "lucide-react";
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
import {
  createAdminUser,
  deleteAdminUsers,
  fetchAdminUsers,
  resetAdminUserPassword,
  updateAdminUser,
  updateAdminUserQuota,
  type AdminUser,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

function formatTime(value?: string | null) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function UsersPageContent() {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [creating, setCreating] = useState({ email: "", password: "", name: "", quota: "0" });
  const [quotaInputs, setQuotaInputs] = useState<Record<string, string>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser[] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeCount = useMemo(() => items.filter((item) => item.status === "active").length, [items]);
  const totalQuota = useMemo(() => items.reduce((sum, item) => sum + Number(item.quota || 0), 0), [items]);
  const selectedUsers = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    return items.filter((item) => selectedSet.has(item.id));
  }, [items, selectedIds]);
  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item.id));
  const deleteCount = deleteTarget?.length ?? 0;
  const deleteDescription =
    deleteCount === 1
      ? `确认删除用户「${deleteTarget?.[0]?.name || deleteTarget?.[0]?.email}」吗？删除后该用户无法继续登录，已有会话会立即失效。`
      : `确认删除选中的 ${deleteCount} 个用户吗？删除后这些用户无法继续登录，已有会话会立即失效。`;

  const load = async () => {
    setIsLoading(true);
    try {
      const data = await fetchAdminUsers({ query });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载用户失败");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    try {
      const data = await createAdminUser({
        email: creating.email.trim(),
        password: creating.password,
        name: creating.name.trim(),
        quota: Number(creating.quota || 0),
      });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      setCreating({ email: "", password: "", name: "", quota: "0" });
      toast.success("用户已创建");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "创建用户失败");
    }
  };

  const handleToggleStatus = async (user: AdminUser) => {
    try {
      const data = await updateAdminUser(user.id, { status: user.status === "active" ? "disabled" : "active" });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "更新用户失败");
    }
  };

  const handleSetQuota = async (user: AdminUser) => {
    try {
      const data = await updateAdminUserQuota(user.id, { amount: Number(quotaInputs[user.id] || 0), mode: "set" });
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      toast.success("额度已更新");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "更新额度失败");
    }
  };

  const handleResetPassword = async (user: AdminUser) => {
    try {
      const data = await resetAdminUserPassword(user.id);
      await navigator.clipboard.writeText(data.password);
      toast.success(`新密码已复制：${data.password}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "重置密码失败");
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds((current) => Array.from(new Set([...current, ...items.map((item) => item.id)])));
      return;
    }
    setSelectedIds([]);
  };

  const openDeleteUsers = (users: AdminUser[]) => {
    if (users.length === 0) {
      toast.error("请先选择要删除的用户");
      return;
    }
    setDeleteTarget(users);
  };

  const handleDeleteUsers = async () => {
    if (!deleteTarget || deleteTarget.length === 0) return;
    setIsDeleting(true);
    try {
      const data = await deleteAdminUsers(deleteTarget.map((user) => user.id));
      setItems(data.items);
      setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      setDeleteTarget(null);
      toast.success(`已删除 ${data.removed} 个用户`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除用户失败");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">用户管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">管理个人用户账号状态、初始配额、额度调整与密码重置</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索邮箱或昵称" className="w-56" />
          <Button className="h-10" onClick={() => void load()}>
            <Search className="size-4" />
            查询
          </Button>
          <Button variant="outline" className="h-10" onClick={() => void load()}>
            <RefreshCw className="size-4" />
            刷新
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          { label: "用户总数", value: items.length, icon: Users },
          { label: "正常用户", value: activeCount, icon: UserCheck },
          { label: "剩余总额度", value: totalQuota, icon: Coins },
        ].map((metric) => {
          const MetricIcon = metric.icon;
          return (
            <Card key={metric.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <div className="text-xs font-medium text-muted-foreground">{metric.label}</div>
                  <div className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                    {metric.value}
                  </div>
                </div>
                <MetricIcon className="size-4 text-muted-foreground" />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Plus className="size-4 text-primary" />
            创建个人用户
          </div>
          <div className="grid gap-3 md:grid-cols-[1.2fr_1fr_1fr_110px_auto]">
            <Input aria-label="邮箱" value={creating.email} onChange={(event) => setCreating((current) => ({ ...current, email: event.target.value }))} placeholder="邮箱" />
            <Input aria-label="昵称" value={creating.name} onChange={(event) => setCreating((current) => ({ ...current, name: event.target.value }))} placeholder="昵称" />
            <Input aria-label="初始密码" type="password" value={creating.password} onChange={(event) => setCreating((current) => ({ ...current, password: event.target.value }))} placeholder="初始密码" />
            <Input aria-label="初始额度" type="number" value={creating.quota} onChange={(event) => setCreating((current) => ({ ...current, quota: event.target.value }))} placeholder="额度" className="tabular-nums" />
            <Button className="h-10" onClick={() => void handleCreate()}>
              创建
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
              onClick={() => openDeleteUsers(selectedUsers)}
              disabled={selectedUsers.length === 0 || isDeleting}
            >
              {isDeleting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
              删除所选
            </Button>
            {selectedUsers.length > 0 ? (
              <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-medium tabular-nums text-accent-foreground">
                已选择 {selectedUsers.length} 项
              </span>
            ) : null}
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[1020px]">
              <div className="grid grid-cols-[44px_minmax(220px,1.4fr)_90px_90px_120px_160px_300px] items-center gap-3 border-b border-border bg-secondary/55 px-5 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                  aria-label="选择全部用户"
                />
                <span>用户</span>
                <span>状态</span>
                <span>额度</span>
                <span>图片 / 消耗</span>
                <span>最后登录</span>
                <span>操作</span>
              </div>
              {isLoading ? (
                <div className="flex h-40 items-center justify-center">
                  <LoaderCircle className="size-5 animate-spin text-primary" />
                </div>
              ) : items.length === 0 ? (
                <div className="px-6 py-14 text-center text-sm text-muted-foreground">暂无用户</div>
              ) : (
                items.map((user) => (
                  <div
                    key={user.id}
                    className="grid grid-cols-[44px_minmax(220px,1.4fr)_90px_90px_120px_160px_300px] items-center gap-3 border-b border-border/70 px-5 py-3.5 text-sm transition-colors last:border-0 hover:bg-secondary/35"
                  >
                    <Checkbox
                      checked={selectedIds.includes(user.id)}
                      onCheckedChange={(checked) => {
                        setSelectedIds((current) =>
                          checked
                            ? Array.from(new Set([...current, user.id]))
                            : current.filter((id) => id !== user.id),
                        );
                      }}
                      aria-label={`选择用户 ${user.email}`}
                    />
                    <div className="min-w-0 pr-3">
                      <div className="truncate font-medium text-foreground">{user.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                    </div>
                    <div>
                      <Badge variant={user.status === "active" ? "success" : "secondary"}>
                        {user.status === "active" ? "正常" : "禁用"}
                      </Badge>
                    </div>
                    <div className="font-semibold tabular-nums text-primary">{user.quota}</div>
                    <div className="tabular-nums text-muted-foreground">
                      {user.image_count || 0} / {user.spent_quota || user.quota_used || 0}
                    </div>
                    <div className="text-xs tabular-nums text-muted-foreground">{formatTime(user.last_login_at)}</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Input
                        aria-label={`调整 ${user.email} 额度`}
                        type="number"
                        value={quotaInputs[user.id] ?? String(user.quota)}
                        onChange={(event) => setQuotaInputs((current) => ({ ...current, [user.id]: event.target.value }))}
                        className="h-8 w-20 px-2 text-xs tabular-nums"
                      />
                      <Button variant="outline" size="sm" onClick={() => void handleSetQuota(user)}>
                        改额度
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void handleToggleStatus(user)}>
                        {user.status === "active" ? "禁用" : "启用"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-foreground"
                        aria-label={`重置并复制 ${user.email} 密码`}
                        title="重置密码并复制"
                        onClick={() => void handleResetPassword(user)}
                      >
                        <Copy className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
                        onClick={() => openDeleteUsers([user])}
                        aria-label={`删除用户 ${user.email}`}
                        title="删除用户"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-[#feece8] text-[#b42d19]">
              <AlertTriangle className="size-4" />
            </div>
            <DialogTitle>{deleteCount === 1 ? "删除用户" : "批量删除用户"}</DialogTitle>
            <DialogDescription>{deleteDescription}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => void handleDeleteUsers()} disabled={isDeleting}>
              {isDeleting ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default function UsersPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);

  if (isCheckingAuth || !session || session.role !== "admin") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  return <UsersPageContent />;
}
