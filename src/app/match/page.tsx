"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ALLOWED_DURATIONS, DurationMinutes } from "@/types/once";
import AnimatedNumber from "@/components/AnimatedNumber";
import { useLiveStats } from "@/components/LiveStatsProvider";

// 仅本地开发时显示的调试入口，线上不会出现
const IS_DEV = process.env.NODE_ENV !== "production";

function MatchQueueContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawDuration = Number(searchParams.get("duration") || 10);
  const initialDuration: DurationMinutes = ALLOWED_DURATIONS.includes(
    rawDuration as DurationMinutes
  )
    ? (rawDuration as DurationMinutes)
    : 10;

  const [poolDuration, setPoolDuration] =
    useState<DurationMinutes>(initialDuration);
  const [waitSec, setWaitSec] = useState<number>(1);
  const [showFallbackPrompt, setShowFallbackPrompt] = useState<boolean>(false);
  const [storageEngine, setStorageEngine] = useState<string>("checking");
  const { stats } = useLiveStats();
  const poolWaiting = stats?.matchingByDuration?.[poolDuration];

  const pending = useRef<Promise<void> | null>(null);
  const stopping = useRef(false);
  const [cancelState, setCancelState] = useState<"waiting" | "busy" | "failed">("waiting");
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    async function requestMatch() {
      try {
        const res = await fetch("/api/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ duration: poolDuration }),
          signal: AbortSignal.timeout(8000),
        });
        const data = await res.json();
        if (!active || stopping.current) return;
        setOffline(!data.ok);
        if (!data.ok) return;
        if (data.storageEngine) setStorageEngine(data.storageEngine);
        if (data.status === "matched" && data.roomId) {
          stopping.current = true;
          router.replace(
            `/chat/${data.roomId}?duration=${data.durationMinutes || poolDuration}`
          );
        }
      } catch {
        if (active && !stopping.current) setOffline(true);
      }
    }
    function poll() {
      if (stopping.current || pending.current) return;
      pending.current = requestMatch().finally(() => { pending.current = null; });
    }
    // Avoid sending a request during Strict Mode's discarded initial effect.
    const first = setTimeout(poll, 0);
    const interval = setInterval(poll, 1500);
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [poolDuration, router]);

  useEffect(() => {
    const timer = setInterval(() => {
      setWaitSec((prev) => {
        const next = prev + 1;
        if (next === 20 && poolDuration !== 10) {
          setShowFallbackPrompt(true);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [poolDuration]);

  const formatSec = (s: number) => {
    const mins = String(Math.floor(s / 60)).padStart(2, "0");
    const secs = String(s % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const handleCancelMatch = async () => {
    if (cancelState === "busy") return;
    stopping.current = true;
    setCancelState("busy");
    // Finish the last enqueue first. A late POST could otherwise restore the queue entry.
    await pending.current;
    try {
      const res = await fetch("/api/match", { method: "DELETE", signal: AbortSignal.timeout(8000) });
      if (!res.ok || !(await res.json()).ok) throw new Error("CANCEL");
      router.replace("/");
    } catch {
      setCancelState("failed");
    }
  };

  const handleSimulatePaired = () => {
    const mockRoomId = "room_" + Math.random().toString(36).slice(2, 8);
    router.push(`/chat/${mockRoomId}?duration=${poolDuration}`);
  };

  return (
    <div className="flex-1 flex flex-col justify-between px-6 pb-6 pt-8">
      <div className="my-auto flex flex-col items-center text-center">
        {/* 雷达波纹 */}
        <div className="relative w-56 h-56 mb-8 flex items-center justify-center">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              aria-hidden
              className="absolute inset-0 rounded-full border border-once-accent/50 animate-radar"
              style={{ animationDelay: `${i * 1.05}s` }}
            />
          ))}
          <div className="absolute w-40 h-40 rounded-full bg-once-accent/10 blur-2xl" />
          <div className="relative w-28 h-28 rounded-full glass flex flex-col items-center justify-center">
            <span className="text-[10px] text-once-muted tracking-[0.2em] mb-0.5">
              已等待
            </span>
            <span className="tabular-timer text-2xl font-semibold text-white">
              {formatSec(waitSec)}
            </span>
          </div>
        </div>

        <h2 className="text-[22px] font-semibold tracking-tight mb-2">
          {cancelState !== "waiting" ? "已停止匹配请求" : offline ? "正在尝试重新连接" : "正在寻找此刻同频的陌生人"}
        </h2>
        <p className="text-sm text-once-secondary max-w-xs leading-relaxed mb-5">
          {cancelState === "failed" ? "未确认退出队列，请重试。" :
            cancelState === "busy" ? "正在退出队列…" :
            offline ? "连接暂时中断，恢复后会继续匹配。" :
            poolWaiting != null && poolWaiting > 1
            ? `${poolDuration} 分钟池里现在有 ${poolWaiting} 人和你一起在等`
            : "保持页面打开，有人进池就会立刻配对"}
        </p>

        <div className="glass-soft inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs text-once-secondary mb-6">
          <span className="w-2 h-2 rounded-full bg-once-calm animate-breathe" />
          <span>{poolDuration} 分钟对话池</span>
          <span className="text-once-muted">·</span>
          <AnimatedNumber
            value={stats?.matching}
            className="text-once-primary font-medium"
          />
          <span>人在匹配</span>
        </div>

        {showFallbackPrompt && cancelState === "waiting" && (
          <div className="w-full p-4 rounded-2xl bg-once-warn/10 border border-once-warn/30 text-left mb-4">
            <p className="text-sm text-once-primary font-medium mb-1">
              当前 {poolDuration} 分钟池等待较久
            </p>
            <p className="text-xs text-once-secondary mb-3">
              要换到默认的 10 分钟对话池试试吗？
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPoolDuration(10);
                  setWaitSec(0);
                  setShowFallbackPrompt(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-once-warn text-slate-950 font-semibold text-xs press"
              >
                切换至 10 分钟池
              </button>
              <button
                type="button"
                onClick={() => setShowFallbackPrompt(false)}
                className="px-3.5 py-2 rounded-xl bg-white/10 text-once-secondary text-xs press"
              >
                继续等待
              </button>
            </div>
          </div>
        )}

        {IS_DEV && (
          <div className="w-full p-3 rounded-2xl bg-black/30 border border-white/10 mb-4 text-left">
            <div className="text-[11px] font-mono text-once-muted mb-2">
              开发调试（线上不显示）· 引擎：
              {storageEngine === "mysql" ? "MySQL 事务" : "服务端内存"}
            </div>
            <button
              type="button"
              onClick={handleSimulatePaired}
              className="w-full py-2 px-3 rounded-xl bg-once-calm/15 border border-once-calm/40 text-once-calm text-xs font-medium hover:bg-once-calm/25 press"
            >
              直接进入单人演示聊天室
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={cancelState === "busy"} onClick={handleCancelMatch}
        className="w-full py-3.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] text-once-primary text-sm font-medium press"
      >
        {cancelState === "busy" ? "正在取消…" : cancelState === "failed" ? "重试退出队列" : "取消匹配"}
      </button>
    </div>
  );
}

export default function MatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-xs text-once-secondary">
          正在加入匹配队列…
        </div>
      }
    >
      <MatchQueueContent />
    </Suspense>
  );
}
