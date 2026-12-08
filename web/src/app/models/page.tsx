"use client";

import { useEffect, useMemo, useState } from "react";
import { BadgeDollarSign, LoaderCircle, RefreshCw, Save, Search, ServerCog } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  fetchModelCatalog,
  refreshChannelModels,
  updateModelPricing,
  type ManagedModel,
  type ModelChannelSummary,
  type ModelPricing,
  type ModelPricingPayload,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

type BillingMode = "tokens" | "fixed";

type DraftPricing = {
  enabled: boolean;
  billing_mode: BillingMode;
  currency: string;
  input_price_per_million: string;
  output_price_per_million: string;
  model_ratio: string;
  completion_ratio: string;
  model_price: string;
  note: string;
};

const ALL_CHANNELS = "__all__";

function stringifyNumber(value: number | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? String(parsed) : "0";
}

function pricingToDraft(pricing: ModelPricing): DraftPricing {
  return {
    enabled: Boolean(pricing.enabled),
    billing_mode: pricing.billing_mode,
    currency: pricing.currency || "USD",
    input_price_per_million: stringifyNumber(pricing.input_price_per_million),
    output_price_per_million: stringifyNumber(pricing.output_price_per_million),
    model_ratio: stringifyNumber(pricing.model_ratio),
    completion_ratio: stringifyNumber(pricing.completion_ratio),
    model_price: stringifyNumber(pricing.model_price),
    note: pricing.note || "",
  };
}

function numberValue(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function draftToPayload(model: string, draft: DraftPricing): ModelPricingPayload {
  return {
    model,
    enabled: draft.enabled,
    billing_mode: draft.billing_mode,
    currency: draft.currency.trim() || "USD",
    input_price_per_million: numberValue(draft.input_price_per_million),
    output_price_per_million: numberValue(draft.output_price_per_million),
    model_ratio: numberValue(draft.model_ratio),
    completion_ratio: numberValue(draft.completion_ratio),
    model_price: numberValue(draft.model_price),
    note: draft.note.trim(),
  };
}

function channelLabel(channel: ModelChannelSummary) {
  if (channel.id === "internal_pool") return "内置账号池";
  return channel.name || channel.id;
}

function ModelsContent() {
  const [models, setModels] = useState<ManagedModel[]>([]);
  const [channels, setChannels] = useState<ModelChannelSummary[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftPricing>>({});
  const [query, setQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState(ALL_CHANNELS);
  const [isLoading, setIsLoading] = useState(true);
  const [savingModel, setSavingModel] = useState("");
  const [refreshingChannel, setRefreshingChannel] = useState("");

  const applyCatalog = (items: ManagedModel[], nextChannels: ModelChannelSummary[]) => {
    setModels(items);
    setChannels(nextChannels);
    setDrafts(Object.fromEntries(items.map((item) => [item.model, pricingToDraft(item.pricing)])));
  };

  const load = async () => {
    setIsLoading(true);
    try {
      const data = await fetchModelCatalog();
      applyCatalog(data.items, data.channels);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载模型失败");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredModels = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return models.filter((item) => {
      const matchesQuery =
        !keyword ||
        item.model.toLowerCase().includes(keyword) ||
        item.channels.some((channel) => channelLabel(channel).toLowerCase().includes(keyword));
      const matchesChannel = channelFilter === ALL_CHANNELS || item.channels.some((channel) => channel.id === channelFilter);
      return matchesQuery && matchesChannel;
    });
  }, [channelFilter, models, query]);

  const updateDraft = (model: ManagedModel, patch: Partial<DraftPricing>) => {
    setDrafts((current) => ({
      ...current,
      [model.model]: {
        ...(current[model.model] ?? pricingToDraft(model.pricing)),
        ...patch,
      },
    }));
  };

  const savePricing = async (model: ManagedModel) => {
    const draft = drafts[model.model] ?? pricingToDraft(model.pricing);
    setSavingModel(model.model);
    try {
      const data = await updateModelPricing(draftToPayload(model.model, draft));
      applyCatalog(data.items, data.channels);
      toast.success("模型计费已保存");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存模型计费失败");
    } finally {
      setSavingModel("");
    }
  };

  const refreshModels = async (channel: ModelChannelSummary) => {
    setRefreshingChannel(channel.id);
    try {
      const data = await refreshChannelModels(channel.id);
      applyCatalog(data.items, data.channels);
      toast.success(`已获取 ${data.models.length} 个模型`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "获取渠道模型失败");
    } finally {
      setRefreshingChannel("");
    }
  };

  return (
    <section className="space-y-5 pb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">模型管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">同步各渠道可用模型并维护 Token 与按次计费标准</p>
        </div>
        <Button variant="outline" className="h-10" onClick={() => void load()}>
          {isLoading ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          刷新
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ServerCog className="size-4 text-primary" />
            渠道模型
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {channels.map((channel) => (
              <div key={channel.id} className="grid min-w-0 gap-3 rounded-lg border border-border bg-secondary/30 p-4 text-sm">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">{channelLabel(channel)}</div>
                    <div className="truncate font-mono text-xs text-muted-foreground">{channel.base_url || channel.type}</div>
                  </div>
                  <Badge variant={channel.enabled ? "success" : "secondary"} className="shrink-0">
                    {channel.enabled ? "启用" : "禁用"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs tabular-nums text-muted-foreground">
                  <span>{channel.model_count ?? channel.models?.length ?? 0} 个模型</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void refreshModels(channel)}
                    disabled={Boolean(refreshingChannel)}
                  >
                    {refreshingChannel === channel.id ? <LoaderCircle className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                    获取
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <BadgeDollarSign className="size-4 text-primary" />
              计费标准
            </div>
            <div className="grid gap-2 sm:grid-cols-[minmax(180px,260px)_180px]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索模型或渠道"
                  className="pl-9"
                />
              </div>
              <Select value={channelFilter} onValueChange={setChannelFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_CHANNELS}>全部渠道</SelectItem>
                  {channels.map((channel) => (
                    <SelectItem key={channel.id} value={channel.id}>
                      {channelLabel(channel)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <div className="xl:min-w-[1120px]">
              <div className="hidden border-b border-border bg-secondary/55 px-4 py-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground xl:grid xl:grid-cols-[minmax(190px,1.3fr)_minmax(150px,1fr)_116px_130px_130px_110px_120px_88px] xl:items-center xl:gap-3">
                <div>模型</div>
                <div>渠道</div>
                <div>模式</div>
                <div>输入价/1M</div>
                <div>输出价/1M</div>
                <div>补全倍率</div>
                <div>固定价/次</div>
                <div>操作</div>
              </div>
              {isLoading ? (
                <div className="flex h-44 items-center justify-center">
                  <LoaderCircle className="size-5 animate-spin text-primary" />
                </div>
              ) : filteredModels.length === 0 ? (
                <div className="px-4 py-12 text-center text-sm text-muted-foreground">没有匹配的模型</div>
              ) : (
                filteredModels.map((model) => {
                  const draft = drafts[model.model] ?? pricingToDraft(model.pricing);
                  return (
                    <div key={model.model} className="grid gap-3 border-b border-border/70 px-4 py-3.5 text-sm transition-colors last:border-0 hover:bg-secondary/30 xl:grid-cols-[minmax(190px,1.3fr)_minmax(150px,1fr)_116px_130px_130px_110px_120px_88px] xl:items-center">
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-semibold text-foreground">{model.model}</div>
                      <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox
                          checked={draft.enabled}
                          onCheckedChange={(checked) => updateDraft(model, { enabled: Boolean(checked) })}
                          className="size-4"
                        />
                        <span>{draft.enabled ? "参与计费" : "停用计费"}</span>
                        {model.configured ? <Badge variant="secondary">已配置</Badge> : null}
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {model.channels.length > 0 ? (
                        model.channels.map((channel) => (
                          <Badge key={channel.id} variant={channel.enabled ? "secondary" : "outline"}>
                            {channelLabel(channel)}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">自定义模型</span>
                      )}
                    </div>
                    <Select value={draft.billing_mode} onValueChange={(value) => updateDraft(model, { billing_mode: value as BillingMode })}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tokens">按 Token</SelectItem>
                        <SelectItem value="fixed">按次</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      aria-label={`${model.model} 输入价/1M`}
                      type="number"
                      min="0"
                      step="0.000001"
                      value={draft.input_price_per_million}
                      onChange={(event) => updateDraft(model, { input_price_per_million: event.target.value })}
                      className="h-9 tabular-nums"
                    />
                    <Input
                      aria-label={`${model.model} 输出价/1M`}
                      type="number"
                      min="0"
                      step="0.000001"
                      value={draft.output_price_per_million}
                      onChange={(event) => updateDraft(model, { output_price_per_million: event.target.value })}
                      className="h-9 tabular-nums"
                    />
                    <Input
                      aria-label={`${model.model} 补全倍率`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.completion_ratio}
                      onChange={(event) => updateDraft(model, { completion_ratio: event.target.value })}
                      className="h-9 tabular-nums"
                    />
                    <Input
                      aria-label={`${model.model} 固定价/次`}
                      type="number"
                      min="0"
                      step="0.000001"
                      value={draft.model_price}
                      onChange={(event) => updateDraft(model, { model_price: event.target.value })}
                      className="h-9 tabular-nums"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9"
                      onClick={() => void savePricing(model)}
                      disabled={Boolean(savingModel)}
                    >
                      {savingModel === model.model ? <LoaderCircle className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                      保存
                    </Button>
                  </div>
                );
              })
            )}
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export default function ModelsPage() {
  const { isCheckingAuth, session } = useAuthGuard(["admin"]);
  if (isCheckingAuth || !session) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  return <ModelsContent />;
}
