"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import { useLiveStats } from "@/components/LiveStatsProvider";

function readMaskCookie(): string {
  if (typeof document === "undefined") return "once_init...";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("once_anon_mask="));
  return match ? decodeURIComponent(match.split("=")[1]) : "once_8f3a...c91e";
}

export default function Navbar() {
  const [mask, setMask] = useState<string>("once_...");
  const { stats, stale } = useLiveStats();

  useEffect(() => {
    setMask(readMaskCookie());
  }, []);

  return (
    <header className="sticky top-0 z-20 px-5 pt-4 pb-3 flex flex-col gap-3 border-b border-white/[0.07] bg-black/30 backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group press">
          <span className="w-[18px] h-[18px] rounded-full border-2 border-once-accent inline-block relative">
            <span className="w-1.5 h-1.5 rounded-full bg-once-cyan absolute top-px right-px" />
          </span>
          <span className="font-semibold tracking-[0.18em] text-[13px] text-once-primary">
            ONCE
          </span>
          <span className="text-[11px] text-once-muted">一晤</span>
        </Link>

        <div className="flex items-center gap-1.5">
          <span
            className="text-[11px] font-mono text-once-secondary glass-soft px-2.5 py-1 rounded-full"
            title="当前浏览器匿名身份掩码（真实凭证受 HttpOnly 保护）"
          >
            {mask}
          </span>
          <Link
            href="/safety"
            className="text-xs text-once-secondary hover:text-once-primary px-2.5 py-1 rounded-full hover:bg-white/[0.06] press"
          >
            安全
          </Link>
        </div>
      </div>

      {/* 实时状态条：在线人数 + 正在匹配人数 */}
      <div
        className="flex items-center gap-2 text-[12px]"
        aria-live="polite"
        aria-label="实时状态"
      >
        <span className="glass-soft rounded-full pl-2.5 pr-3 py-1 flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              stale ? "bg-once-warn" : "bg-once-calm animate-breathe"
            }`}
          />
          <AnimatedNumber
            value={stats?.online}
            className="font-semibold text-once-primary"
          />
          <span className="text-once-secondary">人在线</span>
        </span>
        <span className="glass-soft rounded-full pl-2.5 pr-3 py-1 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-once-accent" />
          <AnimatedNumber
            value={stats?.matching}
            className="font-semibold text-once-primary"
          />
          <span className="text-once-secondary">人正在匹配</span>
        </span>
        {stale && (
          <span className="text-[11px] text-once-warn">连接不稳定</span>
        )}
      </div>
    </header>
  );
}
