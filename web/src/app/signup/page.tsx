"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import webConfig from "@/constants/common-env";
import { fetchRegisterOptions, registerPersonalUser, sendRegisterVerificationCode, type RegisterOptions } from "@/lib/api";
import { useRedirectIfAuthenticated } from "@/lib/use-auth-guard";
import { setStoredAuthSession } from "@/store/auth";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [registerOptions, setRegisterOptions] = useState<RegisterOptions | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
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

  const handleSendCode = async () => {
    setIsSendingCode(true);
    try {
      const data = await sendRegisterVerificationCode(email.trim());
      toast.success(data.required ? "验证码已发送，请检查邮箱" : "当前未启用邮箱验证");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "发送验证码失败");
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleSignup = async (event?: FormEvent) => {
    event?.preventDefault();
    setIsSubmitting(true);
    try {
      const data = await registerPersonalUser({
        email: email.trim(),
        password,
        name: name.trim(),
        verification_code: verificationCode.trim(),
      });
      await setStoredAuthSession({
        key: data.token,
        role: data.user.role,
        subjectId: data.user.id,
        name: data.user.name,
        email: data.user.email,
        quota: data.user.quota,
      });
      router.replace("/image");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "注册失败");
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
      <aside className="hidden flex-col justify-between border-r border-border bg-[#f1f1ed] p-10 xl:p-14 lg:flex">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" />
          <span className="font-mono text-xs tabular-nums text-muted-foreground">v{webConfig.appVersion}</span>
        </div>

        <div className="my-auto max-w-lg space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight leading-tight text-foreground xl:text-4xl">
            创建你的个人影像空间
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            注册完成后即可使用文生图、图生图、个人历史归档与私有提示词库，支持兑换码快速补充创作额度。
          </p>
        </div>

        <div className="border-t border-border/80 pt-5 text-xs text-muted-foreground">
          自托管 AI 图片创作与多用户管理工作台
        </div>
      </aside>

      <div className="flex min-h-full flex-col items-center justify-center bg-card px-5 py-10 sm:px-10">
        <div className="w-full max-w-[392px] space-y-7">
          <div className="space-y-2">
            <div className="lg:hidden">
              <BrandLogo size="md" />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">注册个人账号</h2>
            <p className="text-sm text-muted-foreground">填写基本信息即可立即开启画图创作</p>
          </div>

          <form onSubmit={(event) => void handleSignup(event)} className="space-y-5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="signup-name" className="block text-xs font-medium text-foreground">
                  昵称
                </label>
                <Input
                  id="signup-name"
                  autoComplete="nickname"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="用于展示的个人名称"
                  className="h-11 bg-background focus-visible:bg-card"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="signup-email" className="block text-xs font-medium text-foreground">
                  邮箱
                </label>
                <Input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="h-11 bg-background focus-visible:bg-card"
                />
              </div>
              {registerOptions?.email_verification_enabled ? (
                <div className="space-y-1.5">
                  <label htmlFor="signup-code" className="block text-xs font-medium text-foreground">
                    邮箱验证码
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="signup-code"
                      value={verificationCode}
                      onChange={(event) => setVerificationCode(event.target.value)}
                      placeholder="请输入 6 位验证码"
                      className="h-11 min-w-0 flex-1 bg-background font-mono focus-visible:bg-card"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      className="h-11 shrink-0"
                      onClick={() => void handleSendCode()}
                      disabled={isSendingCode}
                    >
                      {isSendingCode ? <LoaderCircle className="size-4 animate-spin" /> : null}
                      发送验证码
                    </Button>
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <label htmlFor="signup-password" className="block text-xs font-medium text-foreground">
                  密码
                </label>
                <Input
                  id="signup-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="至少 6 位字符"
                  className="h-11 bg-background focus-visible:bg-card"
                />
              </div>
            </div>

            <Button type="submit" size="lg" className="h-11 w-full rounded-xl" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
              注册并登录
            </Button>

            {registerOptions?.linuxdo_oauth_enabled ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 w-full rounded-xl"
                onClick={startLinuxDoOAuth}
              >
                使用 Linux DO 注册 / 登录
              </Button>
            ) : null}

            <div className="border-t border-border/80 pt-5 text-center text-sm text-muted-foreground">
              已有账号？
              <Link href="/login" className="ml-1 font-medium text-foreground underline underline-offset-4 hover:opacity-80">
                去登录
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
