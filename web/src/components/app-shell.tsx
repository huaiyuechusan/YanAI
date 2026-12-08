"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { SystemAnnouncementGate } from "@/components/system-announcement-modal";
import { TopNav } from "@/components/top-nav";

function normalizePathname(pathname: string | null) {
  if (!pathname) return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = normalizePathname(usePathname());
  const isFullBleedStudio = pathname === "/image";
  const isAuthRoute = pathname === "/login" || pathname === "/signup";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <TopNav />
      <SystemAnnouncementGate />
      {isFullBleedStudio ? (
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      ) : isAuthRoute ? (
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      ) : (
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="mx-auto w-full max-w-[1520px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      )}
    </div>
  );
}
