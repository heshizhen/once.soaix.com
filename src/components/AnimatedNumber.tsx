"use client";

import { useEffect, useRef, useState } from "react";

/** 数字变化时平滑滚动过去，而不是瞬间跳变。 */
export default function AnimatedNumber({
  value,
  className,
}: {
  value: number | null | undefined;
  className?: string;
}) {
  const [shown, setShown] = useState<number>(value ?? 0);
  const fromRef = useRef<number>(value ?? 0);

  useEffect(() => {
    if (value == null) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const to = value;
    if (from === to) return;
    const start = performance.now();
    const duration = 500;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const current = Math.round(from + (to - from) * eased);
      setShown(current);
      fromRef.current = current;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {value == null ? "–" : shown.toLocaleString("en-US")}
    </span>
  );
}
