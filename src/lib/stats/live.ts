import { DurationMinutes } from "@/types/once";
import { getMatchingSnapshot } from "@/lib/db/store";

/**
 * 在线人数：靠心跳。浏览器每隔几秒请求一次 /api/stats，
 * 服务端记录「这个匿名身份最后一次出现的时间」，PRESENCE_TTL_MS 内出现过的就算在线。
 * 只在内存里保存哈希后的身份，不落库。
 *
 * 注意：presence 存在进程内存里，只适用于单个 Node 进程（目前的 Docker 部署就是）。
 * 以后如果开多个进程/多台机器，需要把它换成 Redis 或 MySQL 表。
 */
const PRESENCE_TTL_MS = 20_000;
const CACHE_MS = 2_000; // 统计结果缓存 2 秒，避免大量用户同时轮询时打爆数据库
const HISTORY_MINUTES = 60;

export interface HistoryPoint {
  t: number; // 该分钟的起点（毫秒时间戳）
  online: number; // 这一分钟内在线人数的峰值
  matching: number; // 这一分钟内正在匹配人数的峰值
  matched: number; // 这一分钟内成功配对数（近似）
}

export interface LiveStats {
  online: number;
  matching: number;
  matchingByDuration: Record<DurationMinutes, number>;
  matchedLastMinute: number;
  history: HistoryPoint[];
  serverTime: number;
}

interface LiveState {
  presence: Map<string, number>;
  cache?: { at: number; value: LiveStats };
  history: HistoryPoint[];
  bucket?: HistoryPoint;
}

const g = globalThis as unknown as { __onceLive?: LiveState };

function state(): LiveState {
  if (!g.__onceLive) {
    g.__onceLive = { presence: new Map(), history: [] };
  }
  return g.__onceLive;
}

export function touchPresence(tokenHash: string): void {
  state().presence.set(tokenHash, Date.now());
}

function countOnline(now: number): number {
  const s = state();
  let n = 0;
  s.presence.forEach((seenAt, key) => {
    if (now - seenAt > PRESENCE_TTL_MS) s.presence.delete(key);
    else n += 1;
  });
  return n;
}

function rollBucket(now: number, online: number, matching: number, matched: number) {
  const s = state();
  const minuteStart = Math.floor(now / 60_000) * 60_000;

  if (s.bucket && s.bucket.t !== minuteStart) {
    s.history.push(s.bucket);
    // 中间没有人访问的分钟补 0，折线图才不会"跳点"
    for (let t = s.bucket.t + 60_000; t < minuteStart; t += 60_000) {
      s.history.push({ t, online: 0, matching: 0, matched: 0 });
    }
    s.bucket = undefined;
    if (s.history.length > HISTORY_MINUTES) {
      s.history.splice(0, s.history.length - HISTORY_MINUTES);
    }
  }
  if (!s.bucket) {
    s.bucket = { t: minuteStart, online, matching, matched };
  } else {
    s.bucket.online = Math.max(s.bucket.online, online);
    s.bucket.matching = Math.max(s.bucket.matching, matching);
    s.bucket.matched = Math.max(s.bucket.matched, matched);
  }
}

export async function getLiveStats(): Promise<LiveStats> {
  const s = state();
  const now = Date.now();
  if (s.cache && now - s.cache.at < CACHE_MS) return s.cache.value;

  const online = countOnline(now);
  const snap = await getMatchingSnapshot();
  rollBucket(now, online, snap.total, snap.matchedLastMinute);

  const history = s.bucket ? [...s.history, s.bucket] : [...s.history];
  const value: LiveStats = {
    online,
    matching: snap.total,
    matchingByDuration: snap.byDuration,
    matchedLastMinute: snap.matchedLastMinute,
    history,
    serverTime: now,
  };
  s.cache = { at: now, value };
  return value;
}
