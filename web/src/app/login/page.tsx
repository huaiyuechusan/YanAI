"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/brand-logo";
import { PublicAnnouncementLinkButton } from "@/components/system-announcement-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import webConfig from "@/constants/common-env";
import { fetchRegisterOptions, login, type RegisterOptions } from "@/lib/api";
import { useRedirectIfAuthenticated } from "@/lib/use-auth-guard";
import { getDefaultRouteForRole, setStoredAuthSession } from "@/store/auth";

const galleryFrames = [
  {
    src: "/showcase/natural-beauty.jpg",
    title: "自然美颜精修",
    meta: "人像精修 · 图生图",
  },
  {
    src: "/showcase/photo-portrait-v2.jpg",
    title: "电影光影写真",
    meta: "写真风格 · 图生图",
  },
  {
    src: "/showcase/backlight-repair.jpg",
    title: "暗光逆光修复",
    meta: "逆光补光 · 图生图",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      const data = await login({ email: email.trim(), password });
      const sessionKey = data.token || "";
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
              自然留真的 AI 美颜精修工作室
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              专注自然人像精修、胶片写真风格化、暗光逆光补光与发型眼镜美学建议，保留真实肤质与个人特征。
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3.5">
            {galleryFrames.map((frame) => (
              <figure
                key={frame.title}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--yan-shadow-rest)]"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-secondary">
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
          <span>自然美颜精修</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>胶片人像写真</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>暗光逆光修复</span>
          <span aria-hidden="true" className="text-border">·</span>
          <span>高清细节还原</span>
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
            <p className="text-sm text-muted-foreground">使用邮箱与密码登录进入创作工作台</p>
          </div>

          <form onSubmit={(event) => void handleLogin(event)} className="space-y-5">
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

            <Button type="submit" size="lg" className="h-11 w-full rounded-xl" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
              登录
            </Button>

            {registerOptions?.linuxdo_oauth_enabled ? (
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

            <div className="border-t border-border/80 pt-5 text-center text-sm text-muted-foreground">
              还没有账号？
              <Link href="/signup" className="ml-1 font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                注册个人账号
              </Link>
            </div>
            <PublicAnnouncementLinkButton />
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
