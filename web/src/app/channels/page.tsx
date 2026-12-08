"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Pencil, Plus, RefreshCw, TestTube, Trash2, XCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  createChannel,
  deleteChannel,
  fetchChannels,
  refreshChannelModels,
  testChannelModels,
  updateChannel,
  type Channel,
  type ChannelModelTestResult,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

const DEFAULT_CHANNEL_MODELS =
  "gpt-5,gpt-5-1,gpt-5-2,gpt-5-3,gpt-5-3-mini,gpt-5-5,gpt-5-mini,gpt-image-2,codex-gpt-image-2,auto";
const DEFAULT_CHANNEL_TIMEOUT = 300;
const DEFAULT_INTERNAL_POOL_WEIGHT = 1;
const DEFAULT_INTERNAL_POOL_PRIORITY = -1000;

type ChannelForm = {
  name: string;
  base_url: string;
  api_key: string;
  models: string;
  weight: string;
  priority: string;
  timeout: string;
  enabled: boolean;
};

type TextFieldKey = Exclude<keyof ChannelForm, "enabled">;

const EMPTY_FORM: ChannelForm = {
  name: "",
  base_url: "",
  api_key: "",
  models: DEFAULT_CHANNEL_MODELS,
  weight: "1",
  priority: "0",
  timeout: String(DEFAULT_CHANNEL_TIMEOUT),
  enabled: true,
};

const CHANNEL_FIELDS: Array<{
  key: TextFieldKey;
  label: string;
  description: string;
  placeholder: string;
  type?: "number" | "password" | "text";
}> = [
  {
    key: "name",
    label: "名称",
    description: "列表和日志中显示的渠道名称。",
    placeholder: "名称",
  },
  {
    key: "base_url",
    label: "Base URL",
    description: "兼容 OpenAI 的服务根地址。",
    placeholder: "https://api.example.com",
  },
  {
    key: "api_key",
    label: "API Key",
    description: "新增必填，编辑时留空保持原密钥。",
    placeholder: "sk-...",
    type: "password",
  },
  {
    key: "models",
    label: "模型",
    description: "逗号分隔，匹配模型时才会走该渠道。",
    placeholder: "gpt-image-2,codex-gpt-image-2",
  },
  {
    key: "weight",
    label: "权重",
    description: "同优先级下的随机命中权重。",
    placeholder: "1",
    type: "number",
  },
  {
    key: "priority",
    label: "优先级",
    description: "越高越先尝试。",
    placeholder: "0",
    type: "number",
  },
  {
    key: "timeout",
    label: "生图超时",
    description: "图片生成等待时间，单位秒。",
    placeholder: String(DEFAULT_CHANNEL_TIMEOUT),
    type: "number",
  },
];

const PRIMARY_FIELDS = CHANNEL_FIELDS.slice(0, 3);
const MODEL_FIELD = CHANNEL_FIELDS.find((field) => field.key === "models") ?? CHANNEL_FIELDS[3];
const ROUTING_FIELDS = CHANNEL_FIELDS.slice(4);

const resetForm = (): ChannelForm => ({ ...EMPTY_FORM });

const channelToForm = (channel: Channel): ChannelForm => ({
  name: channel.name || "",
  base_url: channel.base_url || "",
  api_key: "",
  models: channel.models?.join(",") || "",
  weight: String(channel.weight ?? DEFAULT_INTERNAL_POOL_WEIGHT),
  priority: String(channel.priority ?? (channel.id === "internal_pool" ? DEFAULT_INTERNAL_POOL_PRIORITY : 0)),
  timeout: String(channel.timeout ?? DEFAULT_CHANNEL_TIMEOUT),
  enabled: channel.enabled,
});

const toNumber = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const channelTypeLabel = (channel: Channel) =>
  channel.type === "internal_pool" ? "内置账号池" : "OpenAI 图片兼容";

const uniqueModels = (models: string[] | undefined) => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of models || []) {
    const model = item.trim();
    if (model && !seen.has(model)) {
      seen.add(model);
      result.push(model);
    }
  }
  return result;
};

function FieldCaption({ field }: { field: (typeof CHANNEL_FIELDS)[number] }) {
  return (
    <label className="block text-xs" title={field.description}>
      <span className="block font-semibold text-foreground">{field.label}</span>
    </label>
  );
}

function FieldHelpStrip() {
  return (
    <div className="grid gap-x-4 gap-y-2 rounded-xl border border-border/70 bg-secondary/55 px-4 py-3 text-xs leading-5 text-muted-foreground sm:grid-cols-2 xl:grid-cols-4">
      {CHANNEL_FIELDS.map((field) => (
        <div key={field.key} className="min-w-0">
          <span className="font-semibold text-foreground">{field.label}</span>
          <span className="mx-1.5 text-border">/</span>
          <span>{field.description}</span>
        </div>
      ))}
    </div>
  );
}

function ChannelsContent() {
  const [items, setItems] = useState<Channel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [savingChannelId, setSavingChannelId] = useState<string | null>(null);
  const [refreshingChannelId, setRefreshingChannelId] = useState<string | null>(null);
  const [testingChannelId, setTestingChannelId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, ChannelModelTestResult>>({});
  const [form, setForm] = useState<ChannelForm>(resetForm);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [editForm, setEditForm] = useState<ChannelForm>(resetForm);
  const [modelTestChannel, setModelTestChannel] = useState<Channel | null>(null);
  const [selectedTestModels, setSelectedTestModels] = useState<string[]>([]);

  const load = async () => {
    setIsLoading(true);
    try {
      const data = await fetchChannels();
      setItems(data.items);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载渠道失败");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    fetchChannels()
      .then((data) => {
        if (isMounted) {
          setItems(data.items);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          toast.error(error instanceof Error ? error.message : "加载渠道失败");
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const updateCreateField = (key: TextFieldKey, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updateEditField = (key: TextFieldKey, value: string) => {
    setEditForm((current) => ({ ...current, [key]: value }));
  };

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      const data = await createChannel({
        name: form.name.trim(),
        base_url: form.base_url.trim(),
        api_key: form.api_key.trim(),
        models: form.models,
        weight: toNumber(form.weight, 1),
        priority: toNumber(form.priority, 0),
        timeout: toNumber(form.timeout, DEFAULT_CHANNEL_TIMEOUT),
        enabled: form.enabled,
      });
      setItems(data.items);
      setForm(resetForm());
      toast.success("渠道已创建");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "创建渠道失败");
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggle = async (channel: Channel) => {
    setSavingChannelId(channel.id);
    try {
      const data = await updateChannel(channel.id, { enabled: !channel.enabled });
      setItems(data.items);
      toast.success(channel.enabled ? "渠道已禁用" : "渠道已启用");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "更新渠道失败");
    } finally {
      setSavingChannelId(null);
    }
  };

  const handleDelete = async (channel: Channel) => {
    setSavingChannelId(channel.id);
    try {
      const data = await deleteChannel(channel.id);
      setItems(data.items);
      toast.success("渠道已删除");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "删除渠道失败");
    } finally {
      setSavingChannelId(null);
    }
  };

  const openModelTestDialog = (channel: Channel) => {
    const models = uniqueModels(channel.models);
    setModelTestChannel(channel);
    const preferredModel = models.find((model) => model === "gpt-image-2") ?? models.find((model) => model === "codex-gpt-image-2") ?? models[0];
    setSelectedTestModels(preferredModel ? [preferredModel] : []);
  };

  const toggleTestModel = (model: string, checked: boolean) => {
    setSelectedTestModels((current) => {
      if (checked) {
        return current.includes(model) ? current : [...current, model];
      }
      return current.filter((item) => item !== model);
    });
  };

  const handleTestModels = async () => {
    const channel = modelTestChannel;
    if (!channel) return;
    if (selectedTestModels.length <= 0) {
      toast.error("请选择至少一个测试模型");
      return;
    }
    setTestingChannelId(channel.id);
    try {
      const result = await testChannelModels(channel.id, selectedTestModels);
      setTestResults((current) => ({ ...current, [channel.id]: result }));
      if (result.ok) {
        toast.success(`${channel.name} 模型测试通过：${result.passed_models?.length ?? result.tested_models.length} 个模型，${result.latency_ms}ms`);
        setModelTestChannel(null);
      } else {
        toast.error(result.error || `${channel.name} 模型测试失败`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "模型测试失败");
    } finally {
      setTestingChannelId(null);
    }
  };

  const handleRefreshModels = async (channel: Channel) => {
    setRefreshingChannelId(channel.id);
    try {
      const data = await refreshChannelModels(channel.id);
      setItems((current) => current.map((item) => (item.id === channel.id ? data.channel : item)));
      toast.success(`${channel.name} 已获取 ${data.models.length} 个模型`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "获取模型列表失败");
    } finally {
      setRefreshingChannelId(null);
    }
  };

  const openEditDialog = (channel: Channel) => {
    setEditingChannel(channel);
    setEditForm(channelToForm(channel));
  };

  const handleSaveEdit = async () => {
    if (!editingChannel) return;
    setSavingChannelId(editingChannel.id);
    try {
      const isInternal = editingChannel.id === "internal_pool";
      const payload = isInternal
        ? {
            enabled: editForm.enabled,
            weight: toNumber(editForm.weight, DEFAULT_INTERNAL_POOL_WEIGHT),
            priority: toNumber(editForm.priority, DEFAULT_INTERNAL_POOL_PRIORITY),
            timeout: toNumber(editForm.timeout, DEFAULT_CHANNEL_TIMEOUT),
          }
        : {
            name: editForm.name.trim(),
            base_url: editForm.base_url.trim(),
            ...(editForm.api_key.trim() ? { api_key: editForm.api_key.trim() } : {}),
            models: editForm.models,
            weight: toNumber(editForm.weight, 1),
            priority: toNumber(editForm.priority, 0),
            timeout: toNumber(editForm.timeout, DEFAULT_CHANNEL_TIMEOUT),
            enabled: editForm.enabled,
          };
      const data = await updateChannel(editingChannel.id, payload);
      setItems(data.items);
      setEditingChannel(null);
      toast.success("渠道配置已保存");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存渠道失败");
    } finally {
      setSavingChannelId(null);
    }
  };

  const isEditingInternal = editingChannel?.id === "internal_pool";
  const candidateTestModels = uniqueModels(modelTestChannel?.models);
  const selectedTestModelSet = new Set(selectedTestModels);
  const modelTestResult = modelTestChannel ? testResults[modelTestChannel.id] : undefined;

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">渠道管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">配置 OpenAI 兼容图片上游渠道、权重优先级与连通性测试</p>
        </div>
        <Button variant="outline" className="h-10" onClick={() => void load()}>
          <RefreshCw className="size-4" />
          刷新
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Plus className="size-4 text-primary" />
              新增 OpenAI 图片兼容渠道
            </div>
            <div className="text-xs text-muted-foreground">填写 OpenAI 兼容地址后，可获取模型列表或测试生图。</div>
          </div>
          <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr_1.15fr]">
            {PRIMARY_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <FieldCaption field={field} />
                <Input
                  type={field.type || "text"}
                  value={form[field.key]}
                  onChange={(event) => updateCreateField(field.key, event.target.value)}
                  placeholder={field.placeholder}
                  autoComplete={field.key === "api_key" ? "new-password" : undefined}
                />
              </div>
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_92px_92px_92px_auto]">
            <div className="space-y-1.5">
              <FieldCaption field={MODEL_FIELD} />
              <Input
                value={form.models}
                onChange={(event) => updateCreateField("models", event.target.value)}
                placeholder={MODEL_FIELD.placeholder}
              />
            </div>
            {ROUTING_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <FieldCaption field={field} />
                <Input
                  type={field.type || "text"}
                  value={form[field.key]}
                  onChange={(event) => updateCreateField(field.key, event.target.value)}
                  placeholder={field.placeholder}
                  className="tabular-nums"
                />
              </div>
            ))}
            <Button
              className="h-10 self-end"
              disabled={isCreating}
              onClick={() => void handleCreate()}
            >
              {isCreating ? <LoaderCircle className="size-4 animate-spin" /> : null}
              创建
            </Button>
          </div>
          <FieldHelpStrip />
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <div className="min-w-[980px]">
              <div className="grid grid-cols-[1.05fr_1.3fr_1.5fr_1fr_84px_310px] items-center gap-3 border-b border-border bg-secondary/55 px-5 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
                <div>名称 / 类型</div>
                <div>Base URL</div>
                <div>模型</div>
                <div>路由参数</div>
                <div>状态</div>
                <div>操作</div>
              </div>
              {isLoading ? (
                <div className="flex h-40 items-center justify-center">
                  <LoaderCircle className="size-5 animate-spin text-primary" />
                </div>
              ) : (
                items.map((channel) => {
                  const testResult = testResults[channel.id];
                  return (
                    <div
                      key={channel.id}
                      className="grid grid-cols-[1.05fr_1.3fr_1.5fr_1fr_84px_310px] items-center gap-3 border-b border-border/70 px-5 py-4 text-sm transition-colors last:border-0 hover:bg-secondary/35"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">{channel.name}</div>
                        <div className="text-xs text-muted-foreground">{channelTypeLabel(channel)}</div>
                      </div>
                      <div className="truncate font-mono text-xs text-muted-foreground" title={channel.base_url || "内置账号池"}>
                        {channel.base_url || "内置账号池"}
                      </div>
                      <div className="truncate text-xs text-muted-foreground" title={channel.models?.join(", ")}>
                        {channel.models?.join(", ")}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-xs tabular-nums">
                        <Badge variant="outline">权重 {channel.weight}</Badge>
                        <Badge variant="outline">优先级 {channel.priority}</Badge>
                        <Badge variant="outline">超时 {channel.timeout ? `${channel.timeout}s` : "未设置"}</Badge>
                      </div>
                      <div>
                        <Badge variant={channel.enabled ? "success" : "secondary"} className="w-fit">
                          {channel.enabled ? "启用" : "禁用"}
                        </Badge>
                      </div>
                      <div className="min-w-0 space-y-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="size-8"
                            title="编辑"
                            aria-label={`编辑渠道 ${channel.name}`}
                            onClick={() => openEditDialog(channel)}
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={refreshingChannelId === channel.id}
                            onClick={() => void handleRefreshModels(channel)}
                          >
                            {refreshingChannelId === channel.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                            获取
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={testingChannelId === channel.id}
                            onClick={() => openModelTestDialog(channel)}
                          >
                            {testingChannelId === channel.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <TestTube className="size-3.5" />}
                            测试
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={savingChannelId === channel.id}
                            onClick={() => void handleToggle(channel)}
                          >
                            {savingChannelId === channel.id ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
                            {channel.enabled ? "禁用" : "启用"}
                          </Button>
                          {channel.id !== "internal_pool" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-[#b42d19] hover:bg-[#feece8] hover:text-[#962212]"
                              title="删除"
                              aria-label={`删除渠道 ${channel.name}`}
                              disabled={savingChannelId === channel.id}
                              onClick={() => void handleDelete(channel)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                        {testResult ? (
                          <div
                            className={
                              testResult.ok
                                ? "flex min-w-0 items-center gap-1.5 text-xs text-[#0f6b43]"
                                : "flex min-w-0 items-center gap-1.5 text-xs text-[#b42d19]"
                            }
                            title={
                              testResult.ok
                                ? (testResult.passed_models || testResult.tested_models).join(", ")
                                : testResult.results?.map((item) => `${item.model}: ${item.error}`).join("; ") ||
                                  testResult.missing_models.join(", ") ||
                                  testResult.error
                            }
                          >
                            {testResult.ok ? <CheckCircle2 className="size-3.5 shrink-0" /> : <XCircle className="size-3.5 shrink-0" />}
                            <span className="truncate tabular-nums">
                              {testResult.ok
                                ? `${testResult.passed_models?.length ?? testResult.tested_models.length} 个模型生图通过 · ${testResult.latency_ms}ms`
                                : (testResult.failed_models?.length || testResult.missing_models.length) > 0
                                  ? `失败 ${(testResult.failed_models || testResult.missing_models).join(", ")}`
                                  : testResult.error || "模型测试失败"}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={Boolean(modelTestChannel)} onOpenChange={(open) => (!open ? setModelTestChannel(null) : null)}>
        <DialogContent showCloseButton={false} className="flex max-h-[86vh] w-[min(94vw,680px)] max-w-none flex-col overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <DialogTitle>选择生图测试模型</DialogTitle>
            <DialogDescription className="leading-6">
              {modelTestChannel ? `${modelTestChannel.name} · ${channelTypeLabel(modelTestChannel)}` : "选择要测试的模型"}
              <span className="block">每个所选模型会实际生成一张测试图片，可能产生渠道费用；收到图片后才算通过。</span>
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-medium tabular-nums text-foreground">已选 {selectedTestModels.length} / {candidateTestModels.length}</div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedTestModels(candidateTestModels)}>
                  全选
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setSelectedTestModels([])}>
                  清空
                </Button>
              </div>
            </div>

            {candidateTestModels.length > 0 ? (
              <div className="grid max-h-[46vh] gap-2 overflow-y-auto rounded-lg border border-border bg-secondary/35 p-3 sm:grid-cols-2">
                {candidateTestModels.map((model) => (
                  <label key={model} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-card">
                    <Checkbox
                      checked={selectedTestModelSet.has(model)}
                      onCheckedChange={(checked) => toggleTestModel(model, checked === true)}
                    />
                    <span className="truncate font-mono text-xs text-foreground" title={model}>{model}</span>
                  </label>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-secondary/35 p-4 text-sm text-muted-foreground">
                该渠道还没有配置可勾选的模型。
              </div>
            )}

            <div role="status" aria-live="polite" className="space-y-2 text-sm">
              {modelTestChannel && testingChannelId === modelTestChannel.id ? (
                <p className="text-muted-foreground">正在向渠道发送生图请求，请等待图片结果…</p>
              ) : modelTestResult ? (
                <div className="space-y-2 rounded-lg border border-border bg-secondary/35 p-3">
                  <p className="font-medium tabular-nums text-foreground">上次测试结果 · {modelTestResult.latency_ms}ms</p>
                  {modelTestResult.results?.map((result) => (
                    <div key={result.model} className={result.ok ? "text-[#0f6b43]" : "text-[#b42d19]"}>
                      <p className="break-words">{result.model}：{result.ok ? `通过，返回 ${result.image_count} 张图片` : "失败"}</p>
                      {result.error ? <p className="mt-1 break-words text-xs leading-5">{result.error}</p> : null}
                    </div>
                  ))}
                  {!modelTestResult.results?.length && modelTestResult.error ? (
                    <p className="break-words text-[#b42d19]">{modelTestResult.error}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <DialogFooter className="border-t border-border px-5 py-4 sm:px-6">
            <Button variant="outline" className="h-10" onClick={() => setModelTestChannel(null)}>
              取消
            </Button>
            <Button
              className="h-10"
              disabled={!modelTestChannel || selectedTestModels.length <= 0 || testingChannelId === modelTestChannel.id}
              onClick={() => void handleTestModels()}
            >
              {modelTestChannel && testingChannelId === modelTestChannel.id ? <LoaderCircle className="size-4 animate-spin" /> : <TestTube className="size-4" />}
              开始测试
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingChannel)} onOpenChange={(open) => (!open ? setEditingChannel(null) : null)}>
        <DialogContent showCloseButton={false} className="flex max-h-[88vh] w-[min(94vw,760px)] max-w-none flex-col overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <DialogTitle>{isEditingInternal ? "配置内置账号池" : "编辑渠道配置"}</DialogTitle>
            <DialogDescription className="leading-6">
              {isEditingInternal ? "内置账号池仅控制是否允许回落调用本地账号。" : "修改渠道名称、地址、模型范围和路由参数。"}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-secondary/40 px-4 py-3 text-sm">
              <Checkbox
                checked={editForm.enabled}
                onCheckedChange={(checked) => setEditForm((current) => ({ ...current, enabled: checked === true }))}
              />
              <span className="font-medium text-foreground">启用该渠道</span>
            </label>

            {isEditingInternal ? (
              <div className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  {ROUTING_FIELDS.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <FieldCaption field={field} />
                      <Input
                        type={field.type || "text"}
                        value={editForm[field.key]}
                        onChange={(event) => updateEditField(field.key, event.target.value)}
                        placeholder={field.placeholder}
                        className="tabular-nums"
                      />
                    </div>
                  ))}
                </div>
                <div className="space-y-2 rounded-lg border border-border bg-secondary/35 p-4 text-sm">
                  <div className="font-semibold text-foreground">内置模型</div>
                  <div className="font-mono text-xs leading-6 text-muted-foreground">{editForm.models}</div>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {CHANNEL_FIELDS.map((field) => (
                  <div key={field.key} className={field.key === "models" ? "space-y-1.5 sm:col-span-2" : "space-y-1.5"}>
                    <FieldCaption field={field} />
                    {field.key === "models" ? (
                      <Textarea
                        value={editForm.models}
                        onChange={(event) => updateEditField("models", event.target.value)}
                        placeholder={field.placeholder}
                        className="min-h-24 font-mono text-xs"
                      />
                    ) : (
                      <Input
                        type={field.type || "text"}
                        value={editForm[field.key]}
                        onChange={(event) => updateEditField(field.key, event.target.value)}
                        placeholder={field.placeholder}
                        autoComplete={field.key === "api_key" ? "new-password" : undefined}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="border-t border-border px-5 py-4 sm:px-6">
            <Button variant="outline" className="h-10" onClick={() => setEditingChannel(null)}>
              取消
            </Button>
            <Button
              className="h-10"
              disabled={Boolean(editingChannel && savingChannelId === editingChannel.id)}
              onClick={() => void handleSaveEdit()}
            >
              {editingChannel && savingChannelId === editingChannel.id ? <LoaderCircle className="size-4 animate-spin" /> : null}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

export default function ChannelsPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);
  if (isCheckingAuth || !session) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  return <ChannelsContent />;
}
