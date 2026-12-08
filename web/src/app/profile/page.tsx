"use client";

import { useEffect, useState } from "react";
import { Gift, LoaderCircle, Save, Sparkles, TestTube, Waypoints } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchMe,
  fetchMyImageChannel,
  redeemMyCode,
  testMyImageChannelModels,
  updateMyImageChannel,
  updateMyProfile,
  type CurrentUser,
  type UserImageChannel,
} from "@/lib/api";
import { useAuthGuard } from "@/lib/use-auth-guard";

const DEFAULT_CHANNEL_MODELS = "gpt-image-2,codex-gpt-image-2,gpt-5-5";
const DEFAULT_CHANNEL_TIMEOUT = 300;

type ImageChannelForm = {
  enabled: boolean;
  name: string;
  base_url: string;
  api_key: string;
  models: string;
  timeout: string;
  hasApiKey: boolean;
};

const emptyImageChannelForm = (): ImageChannelForm => ({
  enabled: false,
  name: "个人生图渠道",
  base_url: "",
  api_key: "",
  models: DEFAULT_CHANNEL_MODELS,
  timeout: String(DEFAULT_CHANNEL_TIMEOUT),
  hasApiKey: false,
});

const channelToForm = (channel?: UserImageChannel | null): ImageChannelForm => ({
  enabled: Boolean(channel?.enabled),
  name: channel?.name || "个人生图渠道",
  base_url: channel?.base_url || "",
  api_key: "",
  models: channel?.models?.join(",") || DEFAULT_CHANNEL_MODELS,
  timeout: String(channel?.timeout ?? DEFAULT_CHANNEL_TIMEOUT),
  hasApiKey: Boolean(channel?.has_api_key),
});

const toNumber = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const uniqueModels = (value: string) => {
  const seen = new Set<string>();
  return value
    .replace(/;/g, ",")
    .replace(/\n/g, ",")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
};

function ProfileContent() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [channelForm, setChannelForm] = useState<ImageChannelForm>(emptyImageChannelForm);
  const [channelTestMessage, setChannelTestMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingChannel, setIsSavingChannel] = useState(false);
  const [isTestingChannel, setIsTestingChannel] = useState(false);

  const load = async () => {
    setIsLoading(true);
    try {
      const [me, imageChannel] = await Promise.all([fetchMe(), fetchMyImageChannel()]);
      setUser(me.user);
      setName(me.user.name || "");
      setChannelForm(channelToForm(imageChannel.channel));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "加载个人信息失败");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const data = await updateMyProfile({ name: name.trim() });
      setUser(data.user);
      toast.success("资料已保存");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setIsSaving(false);
    }
  };

  const channelPayload = () => ({
    enabled: channelForm.enabled,
    name: channelForm.name.trim(),
    base_url: channelForm.base_url.trim(),
    api_key: channelForm.api_key.trim(),
    models: channelForm.models,
    timeout: toNumber(channelForm.timeout, DEFAULT_CHANNEL_TIMEOUT),
  });

  const handleSaveChannel = async () => {
    setIsSavingChannel(true);
    try {
      const data = await updateMyImageChannel(channelPayload());
      setUser(data.user);
      setChannelForm(channelToForm(data.channel));
      setChannelTestMessage(null);
      toast.success("个人生图渠道已保存");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存个人生图渠道失败");
    } finally {
      setIsSavingChannel(false);
    }
  };

  const handleTestChannel = async () => {
    setIsTestingChannel(true);
    try {
      const result = await testMyImageChannelModels({
        ...channelPayload(),
        test_models: uniqueModels(channelForm.models),
      });
      const text = result.ok
        ? `${result.tested_models.length || result.model_count} 个模型可用 · ${result.latency_ms}ms`
        : result.error || "模型测试失败";
      setChannelTestMessage({ ok: result.ok, text });
      if (result.ok) {
        toast.success(text);
      } else {
        toast.error(text);
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : "模型测试失败";
      setChannelTestMessage({ ok: false, text });
      toast.error(text);
    } finally {
      setIsTestingChannel(false);
    }
  };

  const handleRedeem = async () => {
    try {
      const data = await redeemMyCode(code.trim());
      setUser(data.user);
      setCode("");
      toast.success(`兑换成功，增加 ${data.redeem_code.quota} 点额度`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "兑换失败");
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <section className="mx-auto w-full max-w-5xl space-y-5 pb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">个人中心</h1>
        <p className="mt-1 text-sm text-muted-foreground">管理个人资料、可用额度、兑换码与专属生图渠道</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-medium text-muted-foreground">当前账号</div>
                <div className="mt-1 truncate text-lg font-semibold text-foreground">{user?.email}</div>
              </div>
              <Badge variant={user?.status === "disabled" ? "secondary" : "success"}>
                {user?.status === "disabled" ? "已禁用" : "正常"}
              </Badge>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="profile-name" className="block text-xs font-medium text-foreground">
                昵称
              </label>
              <div className="grid gap-2.5 sm:grid-cols-[1fr_auto]">
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="输入昵称"
                />
                <Button className="h-10" onClick={() => void handleSave()} disabled={isSaving}>
                  {isSaving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
                  保存资料
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">可用额度</span>
              <Sparkles className="size-4 text-primary" />
            </div>
            <div>
              <div className="text-4xl font-semibold tracking-tight tabular-nums text-primary">
                {user?.quota ?? 0}
              </div>
              <div className="mt-1.5 text-xs tabular-nums text-muted-foreground">
                累计已消耗 {user?.spent_quota ?? user?.quota_used ?? 0} 点
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Waypoints className="size-4 text-primary" />
              个人生图渠道
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
              <Checkbox
                checked={channelForm.enabled}
                onCheckedChange={(checked) => setChannelForm((current) => ({ ...current, enabled: checked === true }))}
              />
              启用
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>名称</span>
              <Input
                value={channelForm.name}
                onChange={(event) => setChannelForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="个人生图渠道"
                className="font-normal"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>Base URL</span>
              <Input
                value={channelForm.base_url}
                onChange={(event) => setChannelForm((current) => ({ ...current, base_url: event.target.value }))}
                placeholder="https://api.example.com"
                className="font-normal"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>API Key</span>
              <Input
                type="password"
                value={channelForm.api_key}
                onChange={(event) => setChannelForm((current) => ({ ...current, api_key: event.target.value }))}
                placeholder={channelForm.hasApiKey ? "留空保留当前密钥" : "sk-..."}
                autoComplete="new-password"
                className="font-mono font-normal"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-foreground">
              <span>生图超时秒数</span>
              <Input
                type="number"
                value={channelForm.timeout}
                onChange={(event) => setChannelForm((current) => ({ ...current, timeout: event.target.value }))}
                placeholder={String(DEFAULT_CHANNEL_TIMEOUT)}
                className="font-normal tabular-nums"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-foreground md:col-span-2">
              <span>模型</span>
              <Textarea
                value={channelForm.models}
                onChange={(event) => setChannelForm((current) => ({ ...current, models: event.target.value }))}
                placeholder={DEFAULT_CHANNEL_MODELS}
                className="min-h-20 font-mono text-xs font-normal"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
            {channelTestMessage ? (
              <div className={channelTestMessage.ok ? "text-xs font-medium text-[#0f6b43]" : "text-xs font-medium text-[#b42d19]"}>
                {channelTestMessage.text}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                {channelForm.hasApiKey ? "已保存密钥" : "未保存密钥"}
              </div>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-10"
                disabled={isTestingChannel}
                onClick={() => void handleTestChannel()}
              >
                {isTestingChannel ? <LoaderCircle className="size-4 animate-spin" /> : <TestTube className="size-4" />}
                测试
              </Button>
              <Button
                className="h-10"
                disabled={isSavingChannel}
                onClick={() => void handleSaveChannel()}
              >
                {isSavingChannel ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
                保存渠道
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Gift className="size-4 text-primary" />
            兑换额度
          </div>
          <div className="grid gap-2.5 sm:grid-cols-[1fr_auto]">
            <Input
              aria-label="兑换码"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="输入兑换码"
              className="font-mono uppercase"
            />
            <Button className="h-10" onClick={() => void handleRedeem()}>
              立即兑换
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export default function ProfilePage() {
  const { isCheckingAuth, session } = useAuthGuard(["user"]);
  if (isCheckingAuth || !session) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <LoaderCircle className="size-5 animate-spin text-primary" />
      </div>
    );
  }
  return <ProfileContent />;
}
