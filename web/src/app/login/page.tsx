"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { KeyRound, LoaderCircle, Mail } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import webConfig from "@/constants/common-env";
import { fetchRegisterOptions, login, type RegisterOptions } from "@/lib/api";
import { useRedirectIfAuthenticated } from "@/lib/use-auth-guard";
import { getDefaultRouteForRole, setStoredAuthSession } from "@/store/auth";
import { cn } from "@/lib/utils";

type LoginMode = "user" | "admin";

const galleryFrames = [
  {
    src: "/banana-prompt-quicker/images/chinese_mythology_characters.jpg",
    title: "国风角色插画",
    meta: "文生图 · 4:3",
  },
  {
    src: "/banana-prompt-quicker/images/city_art_poster.jpg",
    title: "城市艺术海报",
    meta: "文生图 · 3:4",
  },
  {
    src: "/banana-prompt-quicker/images/brand_miniature_store.jpg",
    title: "微缩概念建筑",
    meta: "文生图 · 1:1",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>("user");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authKey, setAuthKey] = useState("");
  const [registerOptions, setRegisterOptions] = useState<RegisterOptions | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { isCheckingAuth } = useRedirectIfAuthenticated();

  useEffect(() => {
    void fetchRegisterOptions()
      .then(setRegisterOptions)
      .catch(() => setRegisterOptions(null));
  }, []);

  const startLinuxDoOAuth = () => {
    const startPath = registerOptions?.linuxdo_start_url || "/auth/linuxdo/start";
    const apiBase = webConfig.apiUrl.replace(/\/$/, "");
    window.location.href = `${apiBase}${startPath}`;
  };

  const handleLogin = async (event?: FormEvent) => {
    event?.preventDefault();
    setIsSubmitting(true);
    try {
      const data =
        mode === "admin"
          ? await login(authKey.trim())
          : await login({ email: email.trim(), password });
      const sessionKey = mode === "admin" ? authKey.trim() : data.token || "";
      if (!sessionKey) {
        throw new Error("登录未返回有效会话");
      }
      await setStoredAuthSession({
        key: sessionKey,
        role: data.role,
        subjectId: data.subject_id,
        name: data.name,
        email: data.email,
        quota: data.quota,
      });
      router.replace(getDefaultRouteForRole(data.role));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "登录失败");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="grid min-h-full w-full place-items-center bg-background py-8">
        <LoaderCircle className="size-5 animate-spin text-foreground" />
      </div>
    );
  }

  return (
    <div className="grid min-h-full w-full bg-background lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left Gallery Exhibition Column (desktop) */}
      <aside className="hidden flex-col justify-between border-r border-border bg-[#f1f1ed] p-10 xl:p-14 lg:flex">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" />
          <span className="font-mono text-xs tabular-nums text-muted-foreground">v{webConfig.appVersion}</span>
        </div>

        <div className="my-auto py-10 space-y-8">
          <div className="max-w-lg space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight leading-tight text-foreground xl:text-4xl">
              极简画廊式 AI 影像工作台
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              集文生图、图生图参考编辑、提示词库协作、多账号池调度与 WebDAV 归档于一体的自托管创作空间。
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3.5">
            {galleryFrames.map((frame) => (
              <figure
                key={frame.title}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--yan-shadow-rest)]"
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-secondary">
                  <img
                    src={frame.src}
                    alt={frame.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <figcaption className="px-3 py-2.5">
                  <div className="truncate text-xs font-medium text-foreground">{frame.title}</div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">{frame.meta}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/80 pt-5 text-xs text-muted-foreground">
          <span>多账号池调度</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>参考图连续编辑</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>提示词模板分享</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>独立配额管理</span>
        </div>
      </aside>

      {/* Right Clean Auth Form Column */}
      <div className="flex min-h-full flex-col items-center justify-center bg-card px-5 py-10 sm:px-10">
        <div className="w-full max-w-[392px] space-y-7">
          <div className="space-y-2">
            <div className="lg:hidden">
              <BrandLogo size="md" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">登录工作台</h2>
            <p className="text-sm text-muted-foreground">选择个人账号或管理员密钥进入创作与管理界面</p>
          </div>

          <form onSubmit={(event) => void handleLogin(event)} className="space-y-5">
            <div
              role="tablist"
              aria-label="登录身份切换"
              className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 text-sm font-medium"
            >
              {[
                { value: "user" as const, label: "个人登录", icon: Mail },
                { value: "admin" as const, label: "管理员", icon: KeyRound },
              ].map((item) => {
                const Icon = item.icon;
                const active = mode === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={cn(
                      "flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                      active ? "bg-card font-semibold text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                    onClick={() => setMode(item.value)}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {mode === "user" ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-email" className="block text-xs font-medium text-foreground">
                    邮箱
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@example.com"
                    className="h-11 bg-background focus-visible:bg-card"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="block text-xs font-medium text-foreground">
                    密码
                  </label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="请输入登录密码"
                    className="h-11 bg-background focus-visible:bg-card"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label htmlFor="login-admin-key" className="block text-xs font-medium text-foreground">
                  管理员密钥
                </label>
                <Input
                  id="login-admin-key"
                  type="password"
                  autoComplete="current-password"
                  value={authKey}
                  onChange={(event) => setAuthKey(event.target.value)}
                  placeholder="请输入部署配置中的管理密钥"
                  className="h-11 bg-background font-mono focus-visible:bg-card"
                />
              </div>
            )}

            <Button type="submit" size="lg" className="h-11 w-full rounded-xl" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
              登录
            </Button>

            {mode === "user" && registerOptions?.linuxdo_oauth_enabled ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full rounded-xl"
                onClick={startLinuxDoOAuth}
              >
                使用 Linux DO 登录 / 注册
              </Button>
            ) : null}

            {mode === "user" ? (
              <div className="border-t border-border/80 pt-5 text-center text-sm text-muted-foreground">
                还没有账号？
                <Link href="/signup" className="ml-1 font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                  注册个人账号
                </Link>
              </div>
            ) : null}
          </form>

          <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground lg:hidden">
            <span>自托管 AI 图片创作工作台</span>
            <span className="font-mono tabular-nums">v{webConfig.appVersion}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
