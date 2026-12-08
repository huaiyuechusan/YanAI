"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleOff,
  Copy,
  Download,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteAccounts,
  exportAccounts,
  fetchAccounts,
  refreshAccounts,
  updateAccount,
  type Account,
  type AccountStatus,
  type AccountType,
  type CredentialPreview,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";
import { cn } from "@/lib/utils";

import { AccountImportDialog } from "./components/account-import-dialog";

const accountTypeOptions: { label: string; value: AccountType | "all" }[] = [
  { label: "全部类型", value: "all" },
  { label: "Free", value: "Free" },
  { label: "Plus", value: "Plus" },
  { label: "ProLite", value: "ProLite" },
  { label: "Team", value: "Team" },
  { label: "Pro", value: "Pro" },
];

const accountStatusOptions: { label: string; value: AccountStatus | "all" }[] = [
  { label: "全部状态", value: "all" },
  { label: "正常", value: "正常" },
  { label: "限流", value: "限流" },
  { label: "异常", value: "异常" },
  { label: "禁用", value: "禁用" },
];

const statusMeta: Record<
  AccountStatus,
  {
    icon: typeof CheckCircle2;
    badge: ComponentProps<typeof Badge>["variant"];
  }
> = {
  正常: { icon: CheckCircle2, badge: "success" },
  限流: { icon: CircleAlert, badge: "warning" },
  异常: { icon: CircleOff, badge: "danger" },
  禁用: { icon: Ban, badge: "secondary" },
};

const metricCards = [
  { key: "total", label: "账户总数", color: "text-foreground", icon: UserRound },
  { key: "active", label: "正常账户", color: "text-[#0f6b43]", icon: CheckCircle2 },
  { key: "limited", label: "限流账户", color: "text-[#9a5a08]", icon: CircleAlert },
  { key: "abnormal", label: "异常账户", color: "text-[#b42d19]", icon: CircleOff },
  { key: "disabled", label: "禁用账户", color: "text-muted-foreground", icon: Ban },
  { key: "quota", label: "剩余额度", color: "text-foreground", icon: RefreshCw },
] as const;

function isUnlimitedImageQuotaAccount(account: Account) {
  return account.type === "Pro" || account.type === "ProLite";
}

function formatCompact(value: number) {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return String(value);
}

function formatQuota(account: Account) {
  if (isUnlimitedImageQuotaAccount(account)) {
    return "∞";
  }
  if (account.imageQuotaUnknown) {
    return "未知";
  }
  return String(Math.max(0, account.quota));
}

function formatRestoreAt(value?: string | null) {
  if (!value) {
    return { absolute: "—", relative: "" };
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { absolute: value, relative: "" };
  }

  const diffMs = Math.max(0, date.getTime() - Date.now());
  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const relative = diffMs > 0 ? `剩余 ${days}d ${hours}h` : "已到恢复时间";

  const pad = (num: number) => String(num).padStart(2, "0");
  const absolute = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

  return { absolute, relative };
}

function formatQuotaSummary(accounts: Account[]) {
  const availableAccounts = accounts.filter((account) => account.status === "正常");
  if (availableAccounts.some(isUnlimitedImageQuotaAccount)) {
    return "∞";
  }
  if (availableAccounts.some((account) => account.imageQuotaUnknown)) {
    return "未知";
  }
  return formatCompact(availableAccounts.reduce((sum, account) => sum + Math.max(0, account.quota), 0));
}

function maskToken(token?: string) {
  if (!token) return "—";
  if (token.length <= 18) return token;
  return `${token.slice(0, 16)}...${token.slice(-8)}`;
}

function credentialStateLabel(present?: boolean) {
  return present ? "已保存" : "未保存";
}

function credentialStateVariant(present?: boolean): ComponentProps<typeof Badge>["variant"] {
  return present ? "success" : "secondary";
}

function formatCredentialDate(value?: string | null) {
  return formatRestoreAt(value).absolute;
}

function downloadTokens(accounts: Account[]) {
  const content = `${accounts.map((account) => account.access_token).join("\n")}\n`;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `accounts-${Date.now()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadJsonFile(filename: string, value: unknown) {
  const content = `${JSON.stringify(value, null, 2)}\n`;
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function normalizeAccounts(items: Account[]): Account[] {
  return items.map((item) => ({
    ...item,
    type:
      item.type === "Plus" ||
      item.type === "ProLite" ||
      item.type === "Team" ||
      item.type === "Pro" ||
      item.type === "Free"
        ? item.type
        : "Free",
  }));
}

function AccountsPageContent() {
  const didLoadRef = useRef(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<AccountType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("10");
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editType, setEditType] = useState<AccountType>("Free");
  const [editStatus, setEditStatus] = useState<AccountStatus>("正常");
  const [editQuota, setEditQuota] = useState("0");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isExportingSelected, setIsExportingSelected] = useState(false);
  const [isCopyingAccountJson, setIsCopyingAccountJson] = useState(false);
  const [copyingExportField, setCopyingExportField] = useState<string | null>(null);

  const loadAccounts = async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    try {
      const data = await fetchAccounts();
      setAccounts(normalizeAccounts(data.items));
      setSelectedIds((prev) => prev.filter((id) => data.items.some((item) => item.id === id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "加载账户失败";
      toast.error(message);
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (didLoadRef.current) {
      return;
    }
    didLoadRef.current = true;
    void loadAccounts();
  }, []);

  const filteredAccounts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return accounts.filter((account) => {
      const searchMatched =
        normalizedQuery.length === 0 || (account.email ?? "").toLowerCase().includes(normalizedQuery);
      const typeMatched = typeFilter === "all" || account.type === typeFilter;
      const statusMatched = statusFilter === "all" || account.status === statusFilter;
      return searchMatched && typeMatched && statusMatched;
    });
  }, [accounts, query, statusFilter, typeFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredAccounts.length / Number(pageSize)));
  const safePage = Math.min(page, pageCount);
  const startIndex = (safePage - 1) * Number(pageSize);
  const currentRows = filteredAccounts.slice(startIndex, startIndex + Number(pageSize));
  const allCurrentSelected =
    currentRows.length > 0 && currentRows.every((row) => selectedIds.includes(row.id));

  const summary = useMemo(() => {
    const total = accounts.length;
    const active = accounts.filter((item) => item.status === "正常").length;
    const limited = accounts.filter((item) => item.status === "限流").length;
    const abnormal = accounts.filter((item) => item.status === "异常").length;
    const disabled = accounts.filter((item) => item.status === "禁用").length;
    const quota = formatQuotaSummary(accounts);

    return { total, active, limited, abnormal, disabled, quota };
  }, [accounts]);

  const selectedTokens = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    return accounts.filter((item) => selectedSet.has(item.id)).map((item) => item.access_token);
  }, [accounts, selectedIds]);

  const abnormalTokens = useMemo(() => {
    return accounts.filter((item) => item.status === "异常").map((item) => item.access_token);
  }, [accounts]);

  const paginationItems = useMemo(() => {
    const items: (number | "...")[] = [];
    const start = Math.max(1, safePage - 1);
    const end = Math.min(pageCount, safePage + 1);

    if (start > 1) items.push(1);
    if (start > 2) items.push("...");
    for (let current = start; current <= end; current += 1) items.push(current);
    if (end < pageCount - 1) items.push("...");
    if (end < pageCount) items.push(pageCount);

    return items;
  }, [pageCount, safePage]);

  const handleDeleteTokens = async (tokens: string[]) => {
    if (tokens.length === 0) {
      toast.error("请先选择要删除的账户");
      return;
    }

    setIsDeleting(true);
    try {
      const data = await deleteAccounts(tokens);
      setAccounts(normalizeAccounts(data.items));
      setSelectedIds((prev) => prev.filter((id) => data.items.some((item) => item.id === id)));
      toast.success(`删除 ${data.removed ?? 0} 个账户`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "删除账户失败";
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRefreshAccounts = async (accessTokens: string[]) => {
    if (accessTokens.length === 0) {
      toast.error("没有需要刷新的账户");
      return;
    }

    setIsRefreshing(true);
    try {
      const data = await refreshAccounts(accessTokens);
      setAccounts(normalizeAccounts(data.items));
      setSelectedIds((prev) => prev.filter((id) => data.items.some((item) => item.id === id)));
      if (data.errors.length > 0) {
        const firstError = data.errors[0]?.error;
        toast.error(
          `刷新成功 ${data.refreshed} 个，失败 ${data.errors.length} 个${firstError ? `，首个错误：${firstError}` : ""}`,
        );
      } else {
        toast.success(`刷新成功 ${data.refreshed} 个账户`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "刷新账户失败";
      toast.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCopyVisibleValue = async (label: string, value?: string | null) => {
    const text = String(value || "").trim();
    if (!text) {
      toast.error(`${label} 没有可复制内容`);
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} 已复制`);
    } catch {
      toast.error("复制失败，请检查浏览器剪贴板权限");
    }
  };

  const handleExportSelectedAccounts = async () => {
    if (selectedTokens.length === 0) {
      toast.error("请先选择要导出的账户");
      return;
    }

    setIsExportingSelected(true);
    try {
      const data = await exportAccounts(selectedTokens);
      downloadJsonFile(`accounts-selected-${Date.now()}.json`, {
        exported_at: new Date().toISOString(),
        count: data.count,
        items: data.items,
      });
      toast.success(`已导出 ${data.count} 个账号信息`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "导出账号信息失败";
      toast.error(message);
    } finally {
      setIsExportingSelected(false);
    }
  };

  const handleCopyEditingAccountJson = async () => {
    if (!editingAccount) {
      return;
    }

    setIsCopyingAccountJson(true);
    try {
      const data = await exportAccounts([editingAccount.access_token]);
      const item = data.items[0];
      if (!item) {
        toast.error("未找到账号完整信息");
        return;
      }
      await navigator.clipboard.writeText(`${JSON.stringify(item, null, 2)}\n`);
      toast.success("完整账号 JSON 已复制");
    } catch (error) {
      const message = error instanceof Error ? error.message : "复制完整账号 JSON 失败";
      toast.error(message);
    } finally {
      setIsCopyingAccountJson(false);
    }
  };

  const handleCopyExportedAccountValue = async (field: string, label: string) => {
    if (!editingAccount) {
      return;
    }

    setCopyingExportField(field);
    try {
      const data = await exportAccounts([editingAccount.access_token]);
      const rawValue = data.items[0]?.[field];
      const text = typeof rawValue === "string" ? rawValue.trim() : rawValue == null ? "" : JSON.stringify(rawValue);
      if (!text) {
        toast.error(`${label} 未保存`);
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success(`${label} 已复制`);
    } catch (error) {
      const message = error instanceof Error ? error.message : `${label} 复制失败`;
      toast.error(message);
    } finally {
      setCopyingExportField(null);
    }
  };

  const openEditDialog = (account: Account) => {
    setEditingAccount(account);
    setEditType(account.type);
    setEditStatus(account.status);
    setEditQuota(String(account.quota));
  };

  const handleUpdateAccount = async () => {
    if (!editingAccount) {
      return;
    }

    setIsUpdating(true);
    try {
      const data = await updateAccount(editingAccount.access_token, {
        type: editType,
        status: editStatus,
        quota: Number(editQuota || 0),
      });
      setAccounts(normalizeAccounts(data.items));
      setSelectedIds((prev) => prev.filter((id) => data.items.some((item) => item.id === id)));
      setEditingAccount(null);
      toast.success("账号信息已更新");
    } catch (error) {
      const message = error instanceof Error ? error.message : "更新账号失败";
      toast.error(message);
    } finally {
      setIsUpdating(false);
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentRows.map((item) => item.id)])));
      return;
    }
    setSelectedIds((prev) => prev.filter((id) => !currentRows.some((row) => row.id === id)));
  };

  const renderVisibleCopyButton = (label: string, value?: string | null) => (
    <button
      type="button"
      className="cursor-pointer rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
      title={`复制 ${label}`}
      aria-label={`复制 ${label}`}
      onClick={() => void handleCopyVisibleValue(label, value)}
    >
      <Copy className="size-3.5" />
    </button>
  );

  const renderExportCopyButton = (label: string, field: string, present?: boolean) => (
    <button
      type="button"
      className="cursor-pointer rounded-md p-1 text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
      title={`复制完整 ${label}`}
      aria-label={`复制完整 ${label}`}
      disabled={!present || copyingExportField !== null || isCopyingAccountJson}
      onClick={() => void handleCopyExportedAccountValue(field, label)}
    >
      {copyingExportField === field ? <LoaderCircle className="size-3.5 animate-spin" /> : <Copy className="size-3.5" />}
    </button>
  );

  return (
    <section className="space-y-5 pb-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">号池管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">集中查看 ChatGPT 账号状态、可用额度、自动恢复时间与导入导出</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="h-10"
            onClick={() => void loadAccounts()}
            disabled={isLoading || isRefreshing || isDeleting}
          >
            <RefreshCw className={cn("size-4", isLoading ? "animate-spin" : "")} />
            刷新
          </Button>
          <Button
            variant="outline"
            className="h-10"
            onClick={() => void handleRefreshAccounts(accounts.map((item) => item.access_token))}
            disabled={isLoading || isRefreshing || isDeleting || accounts.length === 0}
          >
            <RefreshCw className={cn("size-4", isRefreshing ? "animate-spin" : "")} />
            一键刷新所有账号信息和额度
          </Button>
          <AccountImportDialog
            disabled={isLoading || isRefreshing || isDeleting}
            onImported={(items) => {
              setAccounts(normalizeAccounts(items));
              setSelectedIds([]);
              setPage(1);
            }}
          />
          <Button
            variant="outline"
            className="h-10"
            onClick={() => downloadTokens(accounts)}
            disabled={accounts.length === 0}
          >
            <Download className="size-4" />
            导出全部 Token
          </Button>
        </div>
      </section>

      <Dialog open={Boolean(editingAccount)} onOpenChange={(open) => (!open ? setEditingAccount(null) : null)}>
        <DialogContent showCloseButton={false} className="max-h-[90vh] overflow-y-auto p-6">
          <DialogHeader className="gap-2">
            <DialogTitle>编辑账户</DialogTitle>
            <DialogDescription className="text-sm leading-6">
              手动修改账号状态、类型和额度。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-secondary/50 p-4">
              <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="text-sm font-medium text-foreground">OAuth 凭据</div>
                  <div className="mt-1 text-xs text-muted-foreground">显示保存状态和脱敏摘要，完整值仍只保存在后端。</div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge variant="outline">
                    {editingAccount?.oauthCredentials?.expiresAt ? "有过期时间" : "无过期时间"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyEditingAccountJson()}
                    disabled={isCopyingAccountJson || copyingExportField !== null}
                  >
                    {isCopyingAccountJson ? <LoaderCircle className="size-3.5 animate-spin" /> : <Copy className="size-3.5" />}
                    复制完整 JSON
                  </Button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  ["refresh_token", "refresh_token", editingAccount?.oauthCredentials?.refreshToken],
                  ["id_token", "id_token", editingAccount?.oauthCredentials?.idToken],
                  ["password", "password", editingAccount?.oauthCredentials?.password],
                ].map(([label, field, value]) => {
                  const credential = value as CredentialPreview | undefined;
                  return (
                    <div key={label as string} className="rounded-lg border border-border bg-card px-3 py-2">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">{label as string}</span>
                        <div className="flex items-center gap-1">
                          <Badge variant={credentialStateVariant(credential?.present)} className="rounded-md px-1.5 py-0">
                            {credentialStateLabel(credential?.present)}
                          </Badge>
                          {renderExportCopyButton(label as string, field as string, credential?.present)}
                        </div>
                      </div>
                      <div className="truncate font-mono text-xs text-foreground">
                        {credential?.present ? credential.preview : "—"}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {credential?.present ? `${credential.length} 字符` : "无"}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>access_token</span>
                    {renderVisibleCopyButton("access_token", editingAccount?.access_token)}
                  </div>
                  <div className="mt-1 truncate font-mono text-foreground">
                    {maskToken(editingAccount?.access_token)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>email</span>
                    {renderVisibleCopyButton("email", editingAccount?.email)}
                  </div>
                  <div className="mt-1 truncate font-mono text-foreground">
                    {editingAccount?.email || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>created_at</span>
                    {renderVisibleCopyButton("created_at", editingAccount?.oauthCredentials?.createdAt)}
                  </div>
                  <div className="mt-1 font-mono text-foreground">
                    {formatCredentialDate(editingAccount?.oauthCredentials?.createdAt)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>expires_at</span>
                    {renderVisibleCopyButton("expires_at", editingAccount?.oauthCredentials?.expiresAt)}
                  </div>
                  <div className="mt-1 font-mono text-foreground">
                    {formatCredentialDate(editingAccount?.oauthCredentials?.expiresAt)}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>chatgpt_account_id</span>
                    {renderVisibleCopyButton("chatgpt_account_id", editingAccount?.oauthCredentials?.chatgptAccountId)}
                  </div>
                  <div className="mt-1 truncate font-mono text-foreground">
                    {editingAccount?.oauthCredentials?.chatgptAccountId || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>chatgpt_user_id</span>
                    {renderVisibleCopyButton(
                      "chatgpt_user_id",
                      editingAccount?.oauthCredentials?.chatgptUserId || editingAccount?.user_id,
                    )}
                  </div>
                  <div className="mt-1 truncate font-mono text-foreground">
                    {editingAccount?.oauthCredentials?.chatgptUserId || editingAccount?.user_id || "—"}
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">状态</label>
              <Select value={editStatus} onValueChange={(value) => setEditStatus(value as AccountStatus)}>
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accountStatusOptions
                    .filter((option) => option.value !== "all")
                    .map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">类型</label>
              <Select value={editType} onValueChange={(value) => setEditType(value as AccountType)}>
                <SelectTrigger className="h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {accountTypeOptions
                    .filter((option) => option.value !== "all")
                    .map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">额度</label>
              <Input
                value={editQuota}
                onChange={(event) => setEditQuota(event.target.value)}
                className="h-11"
              />
            </div>
          </div>
          <DialogFooter className="pt-2">
            <Button
              variant="outline"
              className="h-10"
              onClick={() => setEditingAccount(null)}
              disabled={isUpdating}
            >
              取消
            </Button>
            <Button
              className="h-10"
              onClick={() => void handleUpdateAccount()}
              disabled={isUpdating}
            >
              {isUpdating ? <LoaderCircle className="size-4 animate-spin" /> : null}
              保存修改
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section className="space-y-3">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {metricCards.map((item) => {
            const Icon = item.icon;
            const value = summary[item.key];
            return (
              <Card key={item.key} className="min-w-0">
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-muted-foreground">{item.label}</span>
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                  </div>
                  <div className={cn("text-2xl font-semibold tracking-tight tabular-nums", item.color)}>
                    <span className={value === "未知" ? "text-lg" : ""}>
                      {typeof value === "number" ? formatCompact(value) : value}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">账户列表</h2>
            <Badge variant="secondary" className="tabular-nums">
              {filteredAccounts.length}
            </Badge>
          </div>

          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative min-w-[240px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="搜索邮箱"
                className="pl-9"
              />
            </div>
            <Select
              value={typeFilter}
              onValueChange={(value) => {
                setTypeFilter(value as AccountType | "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full lg:w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {accountTypeOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as AccountStatus | "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full lg:w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {accountStatusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading && accounts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <LoaderCircle className="size-5 animate-spin text-primary" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">正在加载账户</p>
                <p className="text-sm text-muted-foreground">从后端同步账号列表和状态。</p>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card
          className={cn(
            "overflow-hidden",
            isLoading && accounts.length === 0 ? "hidden" : "",
          )}
        >
          <CardContent className="space-y-0 p-0 sm:p-0">
            <div className="flex flex-col gap-3 border-b border-border px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleRefreshAccounts(selectedTokens)}
                  disabled={selectedTokens.length === 0 || isRefreshing}
                >
                  {isRefreshing ? <LoaderCircle className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                  刷新选中账号信息和额度
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleExportSelectedAccounts()}
                  disabled={selectedTokens.length === 0 || isExportingSelected}
                >
                  {isExportingSelected ? <LoaderCircle className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  导出所选信息
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
                  onClick={() => void handleDeleteTokens(abnormalTokens)}
                  disabled={abnormalTokens.length === 0 || isDeleting}
                >
                  {isDeleting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  移除异常账号
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
                  onClick={() => void handleDeleteTokens(selectedTokens)}
                  disabled={selectedTokens.length === 0 || isDeleting}
                >
                  {isDeleting ? <LoaderCircle className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  删除所选
                </Button>
                {selectedIds.length > 0 ? (
                  <span className="rounded-md bg-accent px-2.5 py-0.5 text-xs font-medium tabular-nums text-accent-foreground">
                    已选择 {selectedIds.length} 项
                  </span>
                ) : null}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-left">
                <thead className="border-b border-border bg-secondary/55 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="w-12 px-4 py-2.5">
                      <Checkbox
                        aria-label="全选当前页账号"
                        checked={allCurrentSelected}
                        onCheckedChange={(checked) => toggleSelectAll(Boolean(checked))}
                      />
                    </th>
                    <th className="w-56 px-4 py-2.5">Token</th>
                    <th className="w-28 px-4 py-2.5">类型</th>
                    <th className="w-24 px-4 py-2.5">状态</th>
                    <th className="w-56 px-4 py-2.5">账号信息</th>
                    <th className="w-24 px-4 py-2.5">额度</th>
                    <th className="w-40 px-4 py-2.5">恢复时间</th>
                    <th className="w-18 px-4 py-2.5">成功</th>
                    <th className="w-18 px-4 py-2.5">失败</th>
                    <th className="w-28 px-4 py-2.5">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {currentRows.map((account) => {
                    const status = statusMeta[account.status];
                    const StatusIcon = status.icon;

                    return (
                      <tr
                        key={account.id}
                        className="border-b border-border/70 text-sm transition-colors hover:bg-secondary/35"
                      >
                        <td className="px-4 py-3">
                          <Checkbox
                            aria-label={`选择账号 ${account.email ?? maskToken(account.access_token)}`}
                            checked={selectedIds.includes(account.id)}
                            onCheckedChange={(checked) => {
                              setSelectedIds((prev) =>
                                checked
                                  ? Array.from(new Set([...prev, account.id]))
                                  : prev.filter((item) => item !== account.id),
                              );
                            }}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-medium text-foreground">
                              {maskToken(account.access_token)}
                            </span>
                            <button
                              type="button"
                              aria-label="复制 Token"
                              title="复制 Token"
                              className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                              onClick={() => {
                                void navigator.clipboard.writeText(account.access_token);
                                toast.success("token 已复制");
                              }}
                            >
                              <Copy className="size-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">
                            {account.type}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={status.badge} className="inline-flex items-center gap-1">
                            <StatusIcon className="size-3.5" />
                            {account.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs leading-5 text-muted-foreground">{account.email ?? "—"}</div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="info" className="tabular-nums">
                            {formatQuota(account)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs leading-5 tabular-nums text-muted-foreground">
                          {(() => {
                            const restore = formatRestoreAt(account.restoreAt);
                            return (
                              <div className="space-y-0.5">
                                {restore.relative ? <div className="font-medium text-foreground">{restore.relative}</div> : null}
                                <div>{restore.absolute}</div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">{account.success}</td>
                        <td className="px-4 py-3 tabular-nums text-muted-foreground">{account.fail}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-0.5 text-muted-foreground">
                            <button
                              type="button"
                              aria-label="编辑账号"
                              title="编辑账号"
                              className="cursor-pointer rounded-md p-1.5 transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                              onClick={() => openEditDialog(account)}
                              disabled={isUpdating}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="刷新账号额度"
                              title="刷新账号额度"
                              className="cursor-pointer rounded-md p-1.5 transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                              onClick={() => void handleRefreshAccounts([account.access_token])}
                              disabled={isRefreshing}
                            >
                              <RefreshCw className={cn("size-3.5", isRefreshing ? "animate-spin" : "")} />
                            </button>
                            <button
                              type="button"
                              aria-label="删除账号"
                              title="删除账号"
                              className="cursor-pointer rounded-md p-1.5 text-[#b42d19] transition-colors hover:bg-[#feece8] hover:text-[#962212] disabled:opacity-50"
                              onClick={() => void handleDeleteTokens([account.access_token])}
                              disabled={isDeleting}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {!isLoading && currentRows.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
                  <Search className="size-5 text-muted-foreground" />
                  <p className="text-sm font-medium text-foreground">没有匹配的账户</p>
                  <p className="text-sm text-muted-foreground">调整筛选条件或搜索关键字后重试。</p>
                </div>
              ) : null}
            </div>

            <div className="border-t border-border px-4 py-3.5">
              <div className="flex items-center justify-center gap-2.5 overflow-x-auto whitespace-nowrap tabular-nums">
                <div className="shrink-0 text-sm text-muted-foreground">
                  显示第 {filteredAccounts.length === 0 ? 0 : startIndex + 1} -{" "}
                  {Math.min(startIndex + Number(pageSize), filteredAccounts.length)} 条，共{" "}
                  {filteredAccounts.length} 条
                </div>

                <span className="shrink-0 text-sm leading-none text-muted-foreground">
                  {safePage} / {pageCount} 页
                </span>
                <Select
                  value={pageSize}
                  onValueChange={(value) => {
                    setPageSize(value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-9 w-[104px] shrink-0 text-sm leading-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10 / 页</SelectItem>
                    <SelectItem value="20">20 / 页</SelectItem>
                    <SelectItem value="50">50 / 页</SelectItem>
                    <SelectItem value="100">100 / 页</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="上一页"
                  className="shrink-0"
                  disabled={safePage <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                {paginationItems.map((item, index) =>
                  item === "..." ? (
                    <span key={`ellipsis-${index}`} className="px-1 text-sm text-muted-foreground">
                      ...
                    </span>
                  ) : (
                    <Button
                      key={item}
                      variant={item === safePage ? "default" : "outline"}
                      className="h-9 min-w-9 shrink-0 px-3"
                      onClick={() => setPage(item)}
                    >
                      {item}
                    </Button>
                  ),
                )}
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="下一页"
                  className="shrink-0"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage((prev) => Math.min(pageCount, prev + 1))}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </section>
  );
}

export default function AccountsPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);

  if (isCheckingAuth || !session || session.role !== "admin") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-foreground" />
      </div>
    );
  }

  return <AccountsPageContent />;
}
