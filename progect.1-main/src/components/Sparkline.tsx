"use client";

/** 极简折线图：不依赖任何图表库。 */
export default function Sparkline({
  values,
  height = 56,
  className,
}: {
  values: number[];
  height?: number;
  className?: string;
}) {
  const W = 300;
  const H = height;
  const pad = 4;
  const data = values.length >= 2 ? values : [0, values[0] ?? 0];
  const max = Math.max(1, ...data);
  const stepX = (W - pad * 2) / Math.max(1, data.length - 1);
  const pts = data.map((v, i) => ({
    x: pad + i * stepX,
    y: H - pad - (v / max) * (H - pad * 2),
  }));

  // 用二次贝塞尔把折线磨圆
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const mx = (prev.x + cur.x) / 2;
    d += ` Q ${prev.x} ${prev.y} ${mx} ${(prev.y + cur.y) / 2}`;
    if (i === pts.length - 1) d += ` T ${cur.x} ${cur.y}`;
  }
  const area = `${d} L ${pts[pts.length - 1].x} ${H} L ${pts[0].x} ${H} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      width="100%"
      height={H}
      preserveAspectRatio="none"
      role="img"
      aria-label="最近一段时间的匹配人数趋势"
    >
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0A84FF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0A84FF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="spark-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#64D2FF" />
          <stop offset="100%" stopColor="#BF5AF2" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark-fill)" />
      <path
        d={d}
        fill="none"
        stroke="url(#spark-line)"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r="3.5" fill="#fff" />
    </svg>
  );
}
