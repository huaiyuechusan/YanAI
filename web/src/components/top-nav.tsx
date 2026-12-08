"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeDollarSign,
  Boxes,
  ChevronDown,
  FileText,
  Gift,
  Image as ImageIcon,
  Images,
  KeyRound,
  LogOut,
  Megaphone,
  Menu,
  PenLine,
  Settings,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
  Waypoints,
  type LucideIcon,
} from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { GithubRepoBadge } from "@/components/github-repo-badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import webConfig from "@/constants/common-env";
import { cn } from "@/lib/utils";
import { useAnnouncementStore } from "@/store/announcement";
import { clearStoredAuthSession, getStoredAuthSession, type StoredAuthSession } from "@/store/auth";

type NavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  description?: string;
  icon: LucideIcon;
};

type AdminNavGroup = {
  title: string;
  items: NavItem[];
};

const adminPrimaryItems: NavItem[] = [
  { href: "/image", label: "画图创作", icon: Sparkles },
  { href: "/image-manager", label: "图片归档", icon: Images },
  { href: "/prompt-manager", label: "提示词库", icon: PenLine },
];

const adminManagementGroups: AdminNavGroup[] = [
  {
    title: "用户与配额",
    items: [
      { href: "/users", label: "用户管理", shortLabel: "用户", description: "个人账号、配额与密码管理", icon: Users },
      { href: "/redeem-codes", label: "兑换码", shortLabel: "兑换码", description: "批量生成额度码与核销记录", icon: Gift },
    ],
  },
  {
    title: "上游与模型",
    items: [
      { href: "/accounts", label: "账号池", shortLabel: "账号池", description: "上游账号状态、额度与恢复", icon: Boxes },
      { href: "/register", label: "注册机", shortLabel: "注册机", description: "批量自动注册与导入账号", icon: KeyRound },
      { href: "/channels", label: "渠道管理", shortLabel: "渠道", description: "模型渠道路由与权重配置", icon: Waypoints },
      { href: "/models", label: "模型管理", shortLabel: "模型", description: "可用模型目录与定价开关", icon: BadgeDollarSign },
    ],
  },
  {
    title: "运维与系统",
    items: [
      { href: "/logs", label: "系统日志", shortLabel: "日志", description: "请求追踪、报错与耗时审计", icon: FileText },
      { href: "/settings", label: "系统设置", shortLabel: "设置", description: "基础地址、代理、WebDAV 与密钥", icon: Settings },
    ],
  },
];

const adminManagementItems: NavItem[] = adminManagementGroups.flatMap((group) => group.items);
const adminManagementPathSet = new Set(adminManagementItems.map((item) => item.href));

const userNavItems: NavItem[] = [
  { href: "/image", label: "画图创作", icon: Sparkles },
  { href: "/my-images", label: "我的图片", icon: ImageIcon },
  { href: "/prompt-manager", label: "我的提示词", icon: PenLine },
  { href: "/profile", label: "个人中心", icon: User },
];

function normalizePath(pathname: string | null) {
  if (!pathname) return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
}

export function TopNav() {
  const rawPathname = usePathname();
  const pathname = normalizePath(rawPathname);
  const router = useRouter();
  const [session, setSession] = useState<StoredAuthSession | null | undefined>(undefined);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const announcement = useAnnouncementStore((state) => state.announcement);
  const hasUnreadAnnouncement = useAnnouncementStore((state) => state.hasUnread);
  const openAnnouncementDialog = useAnnouncementStore((state) => state.openDialog);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (pathname === "/login" || pathname === "/signup") {
        if (active) setSession(null);
        return;
      }
      const storedSession = await getStoredAuthSession();
      if (active) setSession(storedSession);
    };

    void load();
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    setAdminMenuOpen(false);
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await clearStoredAuthSession();
    router.replace("/login");
  };

  if (pathname === "/login" || pathname === "/signup" || session === undefined || !session) {
    return null;
  }

  const isAdmin = session.role === "admin";
  const roleLabel = isAdmin ? "管理员" : "个人用户";
  const isInAdminManagement = isAdmin && adminManagementPathSet.has(pathname);
  const currentAdminItem = adminManagementItems.find((item) => item.href === pathname);
  const currentPrimaryItem = (isAdmin ? [...adminPrimaryItems, ...adminManagementItems] : userNavItems).find(
    (item) => item.href === pathname,
  );

  return (
    <div className="sticky top-0 z-30 shrink-0">
      <header className="border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1520px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand & Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/image"
              className="group flex shrink-0 items-center rounded-lg whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2"
            >
              <BrandLogo size="sm" interactive />
            </Link>

            <div className="md:hidden">
              <Popover open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                    aria-label="打开导航菜单"
                  >
                    <Menu className="size-3.5 text-muted-foreground" />
                    <span>{currentPrimaryItem?.label || "导航"}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-[min(92vw,340px)] p-3">
                  {isAdmin ? (
                    <div className="space-y-3">
                      <div>
                        <div className="px-2 pb-1.5 text-[11px] font-medium text-muted-foreground">创作与资源</div>
                        <nav aria-label="移动端创作导航" className="grid grid-cols-3 gap-1">
                          {adminPrimaryItems.map((item) => {
                            const active = pathname === item.href;
                            const Icon = item.icon;
                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileMenuOpen(false)}
                                className={cn(
                                  "flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors",
                                  active
                                    ? "bg-primary text-primary-foreground"
                                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                                )}
                              >
                                <Icon className="size-3.5 shrink-0" />
                                <span className="truncate">{item.label.replace("创作", "")}</span>
                              </Link>
                            );
                          })}
                        </nav>
                      </div>
                      {adminManagementGroups.map((group) => (
                        <div key={group.title} className="border-t border-border/70 pt-2.5">
                          <div className="px-2 pb-1.5 text-[11px] font-medium text-muted-foreground">{group.title}</div>
                          <div className="grid grid-cols-2 gap-1">
                            {group.items.map((item) => {
                              const active = pathname === item.href;
                              const Icon = item.icon;
                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={() => setMobileMenuOpen(false)}
                                  className={cn(
                                    "flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium transition-colors",
                                    active
                                      ? "bg-primary text-primary-foreground"
                                      : "text-foreground hover:bg-secondary",
                                  )}
                                >
                                  <Icon className="size-3.5 shrink-0" />
                                  <span className="truncate">{item.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <nav aria-label="移动端导航" className="grid grid-cols-2 gap-1">
                      {userNavItems.map((item) => {
                        const active = pathname === item.href;
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={cn(
                              "flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium transition-colors",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "text-foreground hover:bg-secondary",
                            )}
                          >
                            <Icon className="size-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </nav>
                  )}
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Center: Gallery-Clean Desktop Navigation */}
          <nav aria-label="主导航" className="hidden items-center justify-center gap-1 md:flex">
            {isAdmin ? (
              <>
                {adminPrimaryItems.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                        active
                          ? "bg-primary font-medium text-primary-foreground"
                          : "font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                <Popover open={adminMenuOpen} onOpenChange={setAdminMenuOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-expanded={adminMenuOpen}
                      aria-haspopup="menu"
                      className={cn(
                        "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                        isInAdminManagement || adminMenuOpen
                          ? "bg-primary font-medium text-primary-foreground"
                          : "font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
                      )}
                    >
                      <SlidersHorizontal className="size-3.5 opacity-80" />
                      <span>
                        管理后台
                        {currentAdminItem ? ` · ${currentAdminItem.shortLabel || currentAdminItem.label}` : ""}
                      </span>
                      <ChevronDown
                        className={cn("size-3.5 opacity-75 transition-transform duration-150", adminMenuOpen && "rotate-180")}
                      />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="center" sideOffset={8} className="w-[460px] p-4">
                    <div className="space-y-4">
                      {adminManagementGroups.map((group, groupIndex) => (
                        <div
                          key={group.title}
                          className={cn(groupIndex > 0 && "border-t border-border/75 pt-3.5")}
                        >
                          <div className="mb-2 px-2 text-[11px] font-medium text-muted-foreground">
                            {group.title}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {group.items.map((item) => {
                              const active = pathname === item.href;
                              const Icon = item.icon;
                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={() => setAdminMenuOpen(false)}
                                  className={cn(
                                    "group flex items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                                    active
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-transparent bg-transparent text-foreground hover:border-border hover:bg-secondary/75",
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                                      active
                                        ? "bg-white/15 text-white"
                                        : "bg-secondary text-foreground group-hover:bg-card",
                                    )}
                                  >
                                    <Icon className="size-3.5" />
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate text-[13px] font-semibold leading-5">
                                      {item.label}
                                    </span>
                                    {item.description ? (
                                      <span
                                        className={cn(
                                          "mt-0.5 block truncate text-[11px] leading-4",
                                          active ? "text-white/75" : "text-muted-foreground",
                                        )}
                                      >
                                        {item.description}
                                      </span>
                                    ) : null}
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </>
            ) : (
              userNavItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/35",
                      active
                        ? "bg-primary font-medium text-primary-foreground"
                        : "font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })
            )}
          </nav>

          {/* Right: Role, Version, GitHub, Announcement, Logout */}
          <div className="flex shrink-0 items-center justify-end gap-2">
            {!isAdmin && typeof session.quota === "number" ? (
              <span className="hidden items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-xs tabular-nums text-muted-foreground sm:inline-flex">
                额度 <strong className="font-semibold text-foreground">{session.quota}</strong>
              </span>
            ) : null}
            <span className="hidden rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground sm:inline-block">
              {roleLabel}
            </span>
            <span className="hidden font-mono text-[11px] tabular-nums text-muted-foreground lg:inline-block">
              v{webConfig.appVersion}
            </span>
            <GithubRepoBadge />
            {announcement && announcement.enabled && announcement.content.trim() ? (
              <button
                type="button"
                className="relative inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
                onClick={openAnnouncementDialog}
                aria-label="查看系统公告"
                title={announcement.title || "系统公告"}
              >
                <Megaphone className="size-4" />
                {hasUnreadAnnouncement ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-[#d9462f]"
                  />
                ) : null}
              </button>
            ) : null}
            <button
              type="button"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:outline-none"
              onClick={() => void handleLogout()}
              aria-label="退出登录"
              title="退出登录"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {/* One-Click Admin Sub-Navigation Bar (visible on all admin management routes) */}
      {isInAdminManagement ? (
        <div className="border-b border-border bg-background/95 backdrop-blur-sm">
          <nav
            aria-label="管理后台模块切换"
            className="hide-scrollbar mx-auto flex h-11 max-w-[1520px] items-center gap-4 overflow-x-auto px-4 sm:px-6 md:justify-between md:gap-2 lg:px-8"
          >
            {adminManagementItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex h-full shrink-0 items-center gap-1.5 px-1 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:text-foreground md:first:pl-0 md:last:pr-0",
                    active
                      ? "font-semibold text-foreground"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 opacity-80" />
                  <span>{item.label}</span>
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-primary"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
