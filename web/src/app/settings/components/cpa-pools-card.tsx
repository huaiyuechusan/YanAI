"use client";

import { Import, LoaderCircle, Pencil, Plus, ServerCog, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import { useSettingsStore } from "../store";

export function CPAPoolsCard() {
  const pools = useSettingsStore((state) => state.pools);
  const isLoadingPools = useSettingsStore((state) => state.isLoadingPools);
  const deletingId = useSettingsStore((state) => state.deletingId);
  const loadingFilesId = useSettingsStore((state) => state.loadingFilesId);
  const openAddDialog = useSettingsStore((state) => state.openAddDialog);
  const openEditDialog = useSettingsStore((state) => state.openEditDialog);
  const deletePool = useSettingsStore((state) => state.deletePool);
  const browseFiles = useSettingsStore((state) => state.browseFiles);

  return (
    <Card>
      <CardContent className="space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <ServerCog className="size-5 shrink-0 text-primary" />
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">CPA 连接管理</h2>
              <p className="text-sm text-muted-foreground">先配置连接，再按需查询远程账号并选择导入到本地号池。</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pools.length > 0 ? <Badge variant="secondary" className="tabular-nums">{pools.length} 个连接</Badge> : null}
            <Button className="h-9" onClick={openAddDialog}>
              <Plus className="size-4" />
              添加连接
            </Button>
          </div>
        </div>

        {isLoadingPools ? (
          <div className="flex items-center justify-center py-10">
            <LoaderCircle className="size-5 animate-spin text-primary" />
          </div>
        ) : pools.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-secondary/35 px-6 py-10 text-center">
            <ServerCog className="size-6 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">暂无 CPA 连接</p>
            <p className="text-xs text-muted-foreground">点击「添加连接」保存你的 CLIProxyAPI 信息。</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pools.map((pool) => {
              const isBusy = deletingId === pool.id || loadingFilesId === pool.id;
              const importJob = pool.import_job ?? null;
              const progress = importJob?.total
                ? Math.round((importJob.completed / importJob.total) * 100)
                : 0;

              return (
                <div key={pool.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{pool.name || pool.base_url}</div>
                      <div className="truncate font-mono text-xs text-muted-foreground">{pool.base_url}</div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`编辑连接 ${pool.name || pool.base_url}`}
                        className="cursor-pointer rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-50"
                        onClick={() => openEditDialog(pool)}
                        disabled={isBusy}
                        title="编辑"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`删除连接 ${pool.name || pool.base_url}`}
                        className="cursor-pointer rounded-md p-2 text-[#b42d19] transition-colors hover:bg-[#feece8] hover:text-[#962212] disabled:opacity-50"
                        onClick={() => void deletePool(pool)}
                        disabled={isBusy}
                        title="删除"
                      >
                        {deletingId === pool.id ? (
                          <LoaderCircle className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void browseFiles(pool)}
                      disabled={isBusy}
                    >
                      {loadingFilesId === pool.id ? (
                        <LoaderCircle className="size-3.5 animate-spin" />
                      ) : (
                        <Import className="size-3.5" />
                      )}
                      同步
                    </Button>
                  </div>

                  {importJob ? (
                    <div className="space-y-2 rounded-lg border border-border/80 bg-secondary/35 p-3">
                      <div className="text-xs font-medium text-muted-foreground">导入任务</div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium tabular-nums text-foreground">
                              状态 {importJob.status}，已处理 {importJob.completed}/{importJob.total}
                            </div>
                            <div className="truncate font-mono text-xs text-muted-foreground">
                              任务 {importJob.job_id.slice(0, 8)} · {importJob.created_at}
                            </div>
                          </div>
                          <Badge
                            variant={
                              importJob.status === "completed"
                                ? "success"
                                : importJob.status === "failed"
                                  ? "danger"
                                  : "info"
                            }
                            className="tabular-nums"
                          >
                            {progress}%
                          </Badge>
                        </div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
                          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs tabular-nums text-muted-foreground">
                          <span>新增 {importJob.added}</span>
                          <span>跳过 {importJob.skipped}</span>
                          <span>刷新 {importJob.refreshed}</span>
                          <span>失败 {importJob.failed}</span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        <div className="rounded-lg border border-border/70 bg-secondary/35 px-4 py-3 text-xs leading-6 text-muted-foreground">
          <p className="font-medium text-foreground">使用说明</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            <li>页面进入后先读取系统里已配置的 CPA 连接。</li>
            <li>点击某个连接的「同步」后，会先读取远程账号列表并展示给前端选择。</li>
            <li>确认选择后，后端后台下载对应 access_token 并导入本地号池。</li>
            <li>前端只轮询导入进度，不直接参与 download。</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
