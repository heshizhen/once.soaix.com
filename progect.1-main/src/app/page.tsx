"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ALLOWED_DURATIONS, DurationMinutes } from "@/types/once";
import AnimatedNumber from "@/components/AnimatedNumber";
import Sparkline from "@/components/Sparkline";
import { useLiveStats } from "@/components/LiveStatsProvider";

export default function LandingPage() {
  const router = useRouter();
  const [duration, setDuration] = useState<DurationMinutes>(10);
  const { stats } = useLiveStats();

  const activeIndex = ALLOWED_DURATIONS.indexOf(duration);
  const poolCount = stats?.matchingByDuration?.[duration];

  // 折线图：最近 30 分钟，每分钟「正在匹配」人数的峰值
  const trend = (stats?.history ?? []).slice(-30).map((p) => p.matching);

  const handleStartMatch = () => {
    router.push(`/match?duration=${duration}`);
  };

  return (
    <div className="flex-1 flex flex-col px-6 pb-6 pt-8 gap-7">
      {/* Hero */}
      <section className="flex flex-col items-center text-center">
        <div className="relative w-32 h-32 mb-7 flex items-center justify-center animate-float">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-once-accent/40 via-once-violet/30 to-once-cyan/40 blur-2xl" />
          <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-white/25 via-white/5 to-white/0 border border-white/25 backdrop-blur-xl flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
            <span className="font-semibold text-[13px] tracking-[0.3em] text-white/90 pl-[0.3em]">
              ONCE
            </span>
          </div>
        </div>

        <h1 className="text-[34px] leading-[1.1] font-semibold tracking-tight text-gradient mb-3">
          一期一会，说完即散
        </h1>
        <p className="text-[15px] text-once-secondary max-w-[19rem] leading-relaxed">
          无需注册的随机一对一匿名对话。倒计时归零，文字与语音全部销毁。
        </p>
      </section>

      {/* 实时热度 */}
      <section className="glass-soft rounded-2xl p-4">
        <div className="flex items-end justify-between mb-2">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-once-muted mb-1">
              此刻
            </div>
            <div className="flex items-baseline gap-1.5">
              <AnimatedNumber
                value={stats?.matching}
                className="text-[32px] leading-none font-semibold"
              />
              <span className="text-sm text-once-secondary">人正在匹配</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider text-once-muted mb-1">
              近 1 分钟配对
            </div>
            <div className="flex items-baseline gap-1 justify-end">
              <AnimatedNumber
                value={stats?.matchedLastMinute}
                className="text-xl font-semibold text-once-calm"
              />
              <span className="text-xs text-once-secondary">对</span>
            </div>
          </div>
        </div>
        <Sparkline values={trend} height={52} />
        <div className="flex justify-between text-[10px] text-once-muted mt-1">
          <span>30 分钟前</span>
          <span>现在</span>
        </div>
      </section>

      {/* 时长选择：分段控件 */}
      <section>
        <div className="flex items-center justify-between text-xs text-once-secondary mb-2 px-1">
          <span>选择对话时长</span>
          <span className="text-once-muted">
            {duration === 10 ? "默认 10 分钟" : `已选 ${duration} 分钟`}
          </span>
        </div>

        <div
          className="relative grid grid-cols-4 p-1 rounded-2xl bg-white/[0.06] border border-white/[0.07]"
          role="radiogroup"
          aria-label="选择对话时长"
        >
          <div
            aria-hidden
            className="absolute top-1 bottom-1 left-1 w-[calc(25%-0.25rem)] rounded-xl bg-white/[0.16] shadow-[0_2px_10px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] transition-transform duration-300 ease-apple"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />
          {ALLOWED_DURATIONS.map((item) => {
            const active = item === duration;
            const waiting = stats?.matchingByDuration?.[item];
            return (
              <button
                key={item}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDuration(item)}
                className="relative z-10 py-2 rounded-xl flex flex-col items-center gap-0.5 press"
              >
                <span
                  className={`text-[15px] font-semibold ${
                    active ? "text-white" : "text-once-secondary"
                  }`}
                >
                  {item}
                  <span className="text-[11px] font-normal ml-0.5">分</span>
                </span>
                <span
                  className={`text-[10px] tabular-nums ${
                    active ? "text-once-cyan" : "text-once-muted"
                  }`}
                >
                  {waiting == null ? "–" : `${waiting} 人在等`}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 主按钮 */}
      <section className="flex flex-col gap-2">
        <button
          type="button"
          onClick={handleStartMatch}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-once-accent to-[#5E5CE6] text-white font-semibold text-[16px] shadow-[0_10px_30px_-8px_rgba(10,132,255,0.7)] hover:brightness-110 press"
        >
          开始匹配
        </button>
        <p className="text-center text-xs text-once-muted h-4">
          {poolCount == null
            ? ""
            : poolCount > 0
            ? `${duration} 分钟池里有 ${poolCount} 人正在等你`
            : `你会是 ${duration} 分钟池的第一位，我们会帮你等`}
        </p>
      </section>

      {/* 诚实边界说明（保留原文案） */}
      <section className="mt-auto pt-4 border-t border-white/[0.07]">
        <div className="flex items-start gap-2 text-xs text-once-secondary leading-relaxed">
          <span className="text-once-calm mt-0.5">●</span>
          <p>
            <strong className="text-once-primary font-medium">
              同一匿名身份永久排除再次匹配：
            </strong>
            系统通过服务端加密凭证确保同一匿名身份绝不重逢；但无注册机制
            <span className="text-once-warn">
              无法跨设备、跨浏览器或清除数据后识别同一自然人
            </span>
            。
            <Link
              href="/safety"
              className="text-once-accent hover:text-once-accentHover ml-1"
            >
              了解安全边界
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
