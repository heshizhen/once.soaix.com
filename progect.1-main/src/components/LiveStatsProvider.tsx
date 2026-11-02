"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DurationMinutes } from "@/types/once";

export interface LiveStatsData {
  online: number;
  matching: number;
  matchingByDuration: Record<DurationMinutes, number>;
  matchedLastMinute: number;
  history: { t: number; online: number; matching: number; matched: number }[];
}

interface LiveStatsContextValue {
  stats: LiveStatsData | null; // null = 还没拿到第一次数据
  stale: boolean; // 连续请求失败时为 true
}

const LiveStatsContext = createContext<LiveStatsContextValue>({
  stats: null,
  stale: false,
});

const POLL_MS = 6000; // 心跳间隔；服务端 20 秒没收到就认为离线

export function LiveStatsProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<LiveStatsData | null>(null);
  const [failCount, setFailCount] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      // 标签页在后台时不发请求，也就不会被算作"在线"
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/stats", { cache: "no-store" });
          const data = await res.json();
          if (!alive) return;
          if (data.ok) {
            setStats(data as LiveStatsData);
            setFailCount(0);
          } else {
            setFailCount((n) => n + 1);
          }
        } catch {
          if (alive) setFailCount((n) => n + 1);
        }
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        if (timer) clearTimeout(timer);
        tick();
      }
    };

    tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const value = useMemo(
    () => ({ stats, stale: failCount >= 3 }),
    [stats, failCount]
  );

  return (
    <LiveStatsContext.Provider value={value}>
      {children}
    </LiveStatsContext.Provider>
  );
}

export function useLiveStats(): LiveStatsContextValue {
  return useContext(LiveStatsContext);
}
