"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import { DateRangeFilter } from "@/components/date-range-filter";
import { ImageLightbox } from "@/components/image-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchSystemLogs, type SystemLog } from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

const LogType = {
  Call: "call",
  Account: "account",
  Audit: "audit",
} as const;

const LogStatus = {
  All: "all",
  Success: "success",
  Failed: "failed",
} as const;

const typeLabels: Record<string, string> = {
  [LogType.Call]: "调用日志",
  [LogType.Account]: "账号管理日志",
  [LogType.Audit]: "审计日志",
};

function getDetailText(item: SystemLog, key: string) {
  const value = item.detail?.[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "-";
}

function getUserText(item: SystemLog) {
  const fields = ["user_email", "user_name", "key_name", "user_id", "key_id"];
  for (const field of fields) {
    const value = getDetailText(item, field);
    if (value !== "-") return value;
  }
  return "-";
}

function formatDuration(item: SystemLog) {
  const value = item.detail?.duration_ms;
  return typeof value === "number" ? `${(value / 1000).toFixed(2)} s` : "-";
}

function getUrls(item: SystemLog | null) {
  const urls = item?.detail?.urls;
  return Array.isArray(urls) ? urls.filter((url): url is string => typeof url === "string") : [];
}

function getStatus(item: SystemLog) {
  const status = item.detail?.status;
  if (status === "success") return "成功";
  if (status === "failed") return "失败";
  return "-";
}

function LogsContent() {
  const [items, setItems] = useState<SystemLog[]>([]);
  const [type, setType] = useState<string>(LogType.Call);
  const [status, setStatus] = useState<string>(LogStatus.All);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [detailLog, setDetailLog] = useState<SystemLog | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const detailUrls = getUrls(detailLog);
  const detailImages = detailUrls.map((url, index) => ({ id: `${index}`, src: url }));
  const isCallLog = type === LogType.Call;
  const pageSize = 10;
  const safePage = Math.min(page, pageCount);
  const currentRows = items;

  const loadLogs = async (nextPage = page) => {
    setIsLoading(true);
    try {
      const data = await fetchSystemLogs({
        type,
        status: isCallLog && status !== LogStatus.All ? status : undefined,
        start_date: startDate,
        end_date: endDate,
        user: userQuery.trim(),
        page: nextPage,
        page_size: pageSize,
      });
      setItems(data.items);
      setTotal(data.total);
      setPage(data.page || nextPage);
      setPageCount(data.page_count || 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载日志失败");
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setStatus(LogStatus.All);
    setStartDate("");
    setEndDate("");
    setUserQuery("");
  };

  const openDetail = (item: SystemLog) => {
    setDetailLog(item);
    setDetailOpen(true);
  };

  useEffect(() => {
    void loadLogs(1);
  }, [type, status, startDate, endDate, userQuery]);

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">日志管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">检索接口调用耗时、账号池操作与系统审计记录</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={LogType.Call}>调用日志</SelectItem>
              <SelectItem value={LogType.Account}>账号管理日志</SelectItem>
              <SelectItem value={LogType.Audit}>审计日志</SelectItem>
            </SelectContent>
          </Select>
          {isCallLog ? (
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={LogStatus.All}>全部状态</SelectItem>
                <SelectItem value={LogStatus.Success}>成功</SelectItem>
                <SelectItem value={LogStatus.Failed}>失败</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
          <Input
            value={userQuery}
            onChange={(event) => setUserQuery(event.target.value)}
            placeholder="用户邮箱/昵称/ID"
            className="w-52"
          />
          <DateRangeFilter startDate={startDate} endDate={endDate} onChange={(start, end) => { setStartDate(start); setEndDate(end); }} />
          <Button variant="outline" onClick={clearFilters} className="h-10">
            清除筛选
          </Button>
          <Button onClick={() => void loadLogs()} disabled={isLoading} className="h-10">
            {isLoading ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
            查询
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5 text-sm tabular-nums text-muted-foreground">
            <span>共 <strong className="font-semibold text-foreground">{total}</strong> 条</span>
            <Button variant="ghost" size="sm" onClick={() => void loadLogs()} disabled={isLoading}>
              <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              刷新
            </Button>
          </div>
          <div className="overflow-x-auto">
            <Table className="min-w-[820px]">
              <TableHeader>
                <TableRow>
                  <TableHead>时间</TableHead>
                  <TableHead>类型</TableHead>
                  {isCallLog ? <TableHead>用户/令牌</TableHead> : null}
                  {isCallLog ? <TableHead>调用耗时</TableHead> : null}
                  {isCallLog ? <TableHead>状态</TableHead> : null}
                  <TableHead>简述</TableHead>
                  <TableHead className="w-28">详情</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {currentRows.map((item, index) => (
                  <TableRow key={`${item.time}-${index}`}>
                    <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-muted-foreground">{item.time}</TableCell>
                    <TableCell><Badge variant="secondary">{typeLabels[item.type] || item.type}</Badge></TableCell>
                    {isCallLog ? <TableCell className="text-foreground">{getUserText(item)}</TableCell> : null}
                    {isCallLog ? <TableCell className="font-mono text-xs tabular-nums text-muted-foreground">{formatDuration(item)}</TableCell> : null}
                    {isCallLog ? (
                      <TableCell>
                        <Badge variant={item.detail?.status === "failed" ? "danger" : "success"}>
                          {getStatus(item)}
                        </Badge>
                      </TableCell>
                    ) : null}
                    <TableCell className="max-w-[420px] truncate text-muted-foreground">{item.summary || "-"}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => openDetail(item)}>
                        查看详情
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {!isLoading && items.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-muted-foreground">没有找到日志</div>
          ) : null}
          <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3 text-sm tabular-nums text-muted-foreground">
            <span>第 {safePage} / {pageCount} 页，共 {total} 条</span>
            <Button variant="outline" size="icon" aria-label="上一页" disabled={safePage <= 1} onClick={() => void loadLogs(Math.max(1, safePage - 1))}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="icon" aria-label="下一页" disabled={safePage >= pageCount} onClick={() => void loadLogs(Math.min(pageCount, safePage + 1))}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="w-[min(92vw,920px)]">
          <DialogHeader>
            <DialogTitle>日志详情</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 rounded-lg border border-border bg-secondary/35 p-4 text-sm md:grid-cols-2">
            {Object.entries(detailLog?.detail || {})
              .filter(([key, value]) => key !== "urls" && typeof value !== "object")
              .map(([key, value]) => (
                <div key={key} className="flex items-start justify-between gap-4">
                  <span className="font-mono text-xs text-muted-foreground">{key}</span>
                  <span className="text-right font-medium text-foreground">{String(value)}</span>
                </div>
              ))}
          </div>
          {detailUrls.length ? (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {detailUrls.map((url, index) => (
                <button
                  key={url}
                  type="button"
                  aria-label={`预览日志图片 ${index + 1}`}
                  className="aspect-square cursor-zoom-in overflow-hidden rounded-lg border border-border bg-secondary"
                  onClick={() => {
                    setLightboxIndex(index);
                    setLightboxOpen(true);
                  }}
                >
                  <img src={url} alt={`日志图片 ${index + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
          <pre className="max-h-[60vh] overflow-auto rounded-lg border border-border bg-secondary/45 p-4 font-mono text-xs leading-6 text-foreground">
            {JSON.stringify(detailLog?.detail || {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
      <ImageLightbox
        images={detailImages}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={setLightboxOpen}
        onIndexChange={setLightboxIndex}
      />
    </section>
  );
}

export default function LogsPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);
  if (isCheckingAuth || !session || session.role !== "admin") {
    return <div className="flex min-h-[40vh] items-center justify-center"><LoaderCircle className="size-5 animate-spin text-primary" /></div>;
  }
  return <LogsContent />;
}
