import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { LiveStatsProvider } from "@/components/LiveStatsProvider";

export const metadata: Metadata = {
  title: "ONCE (一晤) — 仅此一次的匿名陌生人对话",
  description:
    "无需注册、随机一对一匹配、文字+语音消息、倒计时结束即销毁、同一匿名身份永久排除再次匹配。",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen text-once-primary flex flex-col items-center justify-center p-0 sm:p-6">
        <LiveStatsProvider>
          <div className="glass w-full max-w-md min-h-screen sm:min-h-[720px] sm:rounded-3xl overflow-hidden flex flex-col">
            <Navbar />
            <main className="flex-1 flex flex-col">{children}</main>
          </div>
        </LiveStatsProvider>
      </body>
    </html>
  );
}
