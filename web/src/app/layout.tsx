import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "颜AI",
  description: "自托管 AI 图片创作与管理工作台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased">
        <Toaster position="top-center" richColors offset={56} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
