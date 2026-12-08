"use client";

import { AlertTriangle, LoaderCircle, Plus, Play, RotateCcw, Save, Square, Trash2, UserPlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { useSettingsStore } from "../../settings/store";

export function RegisterCard() {
  const config = useSettingsStore((state) => state.registerConfig);
  const isLoading = useSettingsStore((state) => state.isLoadingRegister);
  const isSaving = useSettingsStore((state) => state.isSavingRegister);
  const setProxy = useSettingsStore((state) => state.setRegisterProxy);
  const setTotal = useSettingsStore((state) => state.setRegisterTotal);
  const setThreads = useSettingsStore((state) => state.setRegisterThreads);
  const setMode = useSettingsStore((state) => state.setRegisterMode);
  const setTargetQuota = useSettingsStore((state) => state.setRegisterTargetQuota);
  const setTargetAvailable = useSettingsStore((state) => state.setRegisterTargetAvailable);
  const setCheckInterval = useSettingsStore((state) => state.setRegisterCheckInterval);
  const setMailField = useSettingsStore((state) => state.setRegisterMailField);
  const addProvider = useSettingsStore((state) => state.addRegisterProvider);
  const updateProvider = useSettingsStore((state) => state.updateRegisterProvider);
  const deleteProvider = useSettingsStore((state) => state.deleteRegisterProvider);
  const save = useSettingsStore((state) => state.saveRegister);
  const toggle = useSettingsStore((state) => state.toggleRegister);
  const reset = useSettingsStore((state) => state.resetRegister);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-border bg-card p-10">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  if (!config) return null;

  const stats = config.stats || { success: 0, fail: 0, done: 0, running: 0, threads: config.threads };
  const providers = config.mail.providers || [];
  const logs = config.logs || [];
  const updateProviderType = (index: number, type: string) => {
    updateProvider(index, {
      type,
      enable: true,
      ...(type === "cloudflare_temp_email" ? { api_base: "", admin_password: "", domain: [] } : {}),
      ...(type === "tempmail_lol" ? { api_key: "", domain: [] } : {}),
      ...(type === "duckmail" ? { api_key: "", default_domain: "duckmail.sbs" } : {}),
      ...(type === "gptmail" ? { api_key: "", default_domain: "" } : {}),
      ...(type === "moemail" ? { api_base: "https://moemail.app", api_key: "", default_domain: "moemail.app", expiry_time: 3600000 } : {}),
    });
  };

  return (
    <div className="grid h-[calc(100dvh-212px)] min-h-[540px] items-stretch gap-0 overflow-hidden rounded-xl border border-border bg-card shadow-[var(--yan-shadow-rest)] xl:grid-cols-2">
      <section className="space-y-4 overflow-y-auto border-b border-border p-5 xl:border-r xl:border-b-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <UserPlus className="size-5 text-primary" />
              <h2 className="text-base font-semibold tracking-tight text-foreground">注册配置</h2>
            </div>
            <Button size="sm" className="h-9 px-4" onClick={() => void save()} disabled={isSaving || config.enabled}>
              {isSaving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
              保存配置
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">注册模式</label>
              <Select value={config.mode || "total"} onValueChange={(value) => setMode(value as "total" | "quota" | "available")} disabled={config.enabled}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="total">注册总数</SelectItem>
                  <SelectItem value="quota">号池剩余额度</SelectItem>
                  <SelectItem value="available">可用账号数量</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">注册总数</label>
              <Input value={String(config.total)} onChange={(event) => setTotal(event.target.value)} className="tabular-nums" disabled={config.enabled || config.mode !== "total"} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">线程数</label>
              <Input value={String(config.threads)} onChange={(event) => setThreads(event.target.value)} className="tabular-nums" disabled={config.enabled} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">注册代理</label>
              <Input value={config.proxy} onChange={(event) => setProxy(event.target.value)} placeholder="http://127.0.0.1:7890" disabled={config.enabled} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">目标剩余额度</label>
              <Input value={String(config.target_quota || "")} onChange={(event) => setTargetQuota(event.target.value)} className="tabular-nums" disabled={config.enabled || config.mode !== "quota"} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">目标可用账号</label>
              <Input value={String(config.target_available || "")} onChange={(event) => setTargetAvailable(event.target.value)} className="tabular-nums" disabled={config.enabled || config.mode !== "available"} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">检查间隔（秒）</label>
              <Input value={String(config.check_interval || "")} onChange={(event) => setCheckInterval(event.target.value)} className="tabular-nums" disabled={config.enabled || config.mode === "total"} />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">邮箱配置</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">可配置多个 provider，按启用顺序轮换。</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addProvider} disabled={config.enabled}>
                <Plus className="size-3.5" />
                添加
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">请求超时</label>
                <Input value={String(config.mail.request_timeout || "")} onChange={(event) => setMailField("request_timeout", event.target.value)} className="tabular-nums" disabled={config.enabled} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">等待验证码超时</label>
                <Input value={String(config.mail.wait_timeout || "")} onChange={(event) => setMailField("wait_timeout", event.target.value)} className="tabular-nums" disabled={config.enabled} />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">轮询间隔</label>
                <Input value={String(config.mail.wait_interval || "")} onChange={(event) => setMailField("wait_interval", event.target.value)} className="tabular-nums" disabled={config.enabled} />
              </div>
            </div>

            <div className="space-y-3">
              {providers.map((provider, index) => {
                const type = String(provider.type || "tempmail_lol");
                const domains = Array.isArray(provider.domain) ? provider.domain.map(String).join("\n") : "";
                return (
                  <div key={index} className="space-y-3 border-t border-border/70 pt-3 first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
                        <Checkbox checked={Boolean(provider.enable)} onCheckedChange={(checked) => updateProvider(index, { enable: Boolean(checked) })} disabled={config.enabled} />
                        启用
                      </label>
                      <button
                        type="button"
                        aria-label="删除邮箱服务商"
                        className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[#feece8] hover:text-[#b42d19] disabled:opacity-50"
                        onClick={() => deleteProvider(index)}
                        disabled={config.enabled || providers.length <= 1}
                        title="删除 provider"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-foreground">类型</label>
                        <Select value={type} onValueChange={(value) => updateProviderType(index, value)} disabled={config.enabled}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cloudflare_temp_email">cloudflare_temp_email</SelectItem>
                            <SelectItem value="tempmail_lol">tempmail_lol</SelectItem>
                            <SelectItem value="duckmail">duckmail</SelectItem>
                            <SelectItem value="gptmail">gptmail(未测试)</SelectItem>
                            <SelectItem value="moemail">moemail</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {type === "cloudflare_temp_email" ? (
                        <>
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium text-foreground">API Base</label>
                            <Input value={String(provider.api_base || "")} onChange={(event) => updateProvider(index, { api_base: event.target.value })} disabled={config.enabled} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium text-foreground">Admin Password</label>
                            <Input value={String(provider.admin_password || "")} onChange={(event) => updateProvider(index, { admin_password: event.target.value })} disabled={config.enabled} />
                          </div>
                        </>
                      ) : null}
                      {type === "moemail" ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-foreground">API Base</label>
                          <Input value={String(provider.api_base || "https://moemail.app")} onChange={(event) => updateProvider(index, { api_base: event.target.value })} disabled={config.enabled} />
                        </div>
                      ) : null}
                      {type === "tempmail_lol" || type === "duckmail" || type === "gptmail" || type === "moemail" ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-foreground">API Key</label>
                          <Input value={String(provider.api_key || "")} onChange={(event) => updateProvider(index, { api_key: event.target.value })} disabled={config.enabled} />
                        </div>
                      ) : null}
                      {type === "duckmail" || type === "gptmail" || type === "moemail" ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-foreground">Default Domain</label>
                          <Input value={String(provider.default_domain || "")} onChange={(event) => updateProvider(index, { default_domain: event.target.value })} placeholder={type === "duckmail" ? "duckmail.sbs" : type === "moemail" ? "moemail.app" : ""} disabled={config.enabled} />
                        </div>
                      ) : null}
                      {type === "moemail" ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-foreground">Expiry Time(ms)</label>
                          <Input value={String(provider.expiry_time || "")} onChange={(event) => updateProvider(index, { expiry_time: Number(event.target.value) || "" })} placeholder="3600000" className="tabular-nums" disabled={config.enabled} />
                        </div>
                      ) : null}
                    </div>

                    {type === "tempmail_lol" || type === "cloudflare_temp_email" || type === "moemail" ? (
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-foreground">Domain</label>
                        <Textarea value={domains} onChange={(event) => updateProvider(index, { domain: event.target.value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean) })} placeholder="每行一个域名，留空则使用服务默认域名" className="min-h-20 font-mono text-xs" disabled={config.enabled} />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

      </section>

      <section className="flex min-h-0 flex-col p-5">
        <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-foreground">运行结果</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">SSE 实时推送当前状态</p>
              </div>
              <Badge variant={config.enabled ? "success" : "secondary"}>
                {config.enabled ? "运行中" : "已停止"}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["成功 / 成功率", `${stats.success} / ${stats.success_rate || 0}%`],
                ["失败", stats.fail],
                ["完成", stats.done],
                ["运行 / 线程", `${stats.running} / ${stats.threads}`],
                ["运行时间", `${stats.elapsed_seconds || 0}s`],
                ["平均耗时", `${stats.avg_seconds || 0}s`],
                ["当前额度", stats.current_quota || 0],
                ["正常账号", stats.current_available || 0],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-border bg-secondary/35 px-3 py-2">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="mt-1 text-base font-semibold tabular-nums text-foreground">{value}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button className="h-10" onClick={() => void toggle()} disabled={isSaving}>
                {isSaving ? <LoaderCircle className="size-4 animate-spin" /> : config.enabled ? <Square className="size-4" /> : <Play className="size-4" />}
                {config.enabled ? "停止" : "启动"}
              </Button>
              <Button variant="outline" className="h-10" onClick={() => void reset()} disabled={isSaving || config.enabled}>
                <RotateCcw className="size-4" />
                重置
              </Button>
              <Button variant="outline" className="h-10" onClick={() => void save()} disabled={isSaving || config.enabled}>
                <Save className="size-4" />
                保存
              </Button>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="size-4 shrink-0" />
              启动之前注意先保存配置。
            </div>
        </div>

        <div className="mt-4 flex min-h-0 flex-1 flex-col space-y-2.5 overflow-hidden border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">实时日志</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">只保留内存中的最近 300 条</p>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {logs.length}
              </Badge>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-secondary/35 p-3 font-mono text-xs leading-6">
              {logs.length === 0 ? (
                <div className="text-muted-foreground">暂无日志</div>
              ) : (
                logs.slice().reverse().map((item, index) => (
                  <div key={`${item.time}-${index}`} className={item.level === "red" ? "text-[#b42d19]" : item.level === "green" ? "text-[#0f6b43]" : item.level === "yellow" ? "text-[#9a5a08]" : "text-foreground"}>
                    <span className="tabular-nums text-muted-foreground">{new Date(item.time).toLocaleTimeString()}</span>
                    <span className="pl-2">{item.text}</span>
                  </div>
                ))
              )}
            </div>
        </div>
      </section>
    </div>
  );
}
