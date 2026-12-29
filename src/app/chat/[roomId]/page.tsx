"use client";

import {
  FormEvent,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ALLOWED_DURATIONS,
  ChatMessage,
  DurationMinutes,
  ReportCategory,
} from "@/types/once";

import { useVoiceDraft } from "./useVoiceDraft";

function ChatRoomContent() {
  const router = useRouter();
  const params = useParams<{ roomId: string }>();
  const roomId = String(params.roomId || "room_demo");
  const searchParams = useSearchParams();
  const rawDuration = Number(searchParams.get("duration") || 10);
  const durationMinutes: DurationMinutes = ALLOWED_DURATIONS.includes(
    rawDuration as DurationMinutes
  )
    ? (rawDuration as DurationMinutes)
    : 10;

  const [serverEndLocalTargetMs, setServerEndLocalTargetMs] = useState<number>(
    () => Date.now() + durationMinutes * 60 * 1000
  );
  const [remainingSec, setRemainingSec] = useState<number>(
    durationMinutes * 60
  );
  const [partnerAlias, setPartnerAlias] = useState<string>("Stranger");
  const [sendError, setSendError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState<string>("");

  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [unread, setUnread] = useState(false);
  const busy = useRef(false);
  const following = useRef(true);
  const syncId = useRef(0);
  const polling = useRef(false);
  const composer = useRef<HTMLTextAreaElement>(null);

  // 举报弹窗状态
  const [showReportModal, setShowReportModal] = useState<boolean>(false);
  const [reportCategory, setReportCategory] =
    useState<ReportCategory>("harassment");

  const listRef = useRef<HTMLDivElement | null>(null);

  const syncWithServer = useCallback(async () => {
    const id = ++syncId.current;
    polling.current = true;
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/sync`, {
        cache: "no-store", signal: AbortSignal.timeout(8000),
      });
      const data = await res.json();
      if (id !== syncId.current) return;
      setOffline(!data.ok);
      if (!data.ok) return;

      if (data.partnerAlias) {
        setPartnerAlias(data.partnerAlias);
      }

      if (data.status !== "active") {
        const reason =
          data.status === "under_review"
            ? "reported"
            : data.endedReason === "timeout" || data.status === "expired"
            ? "timeout"
            : "partner_left";
        router.replace(`/farewell?reason=${reason}&duration=${durationMinutes}`);
        return;
      }

      if (typeof data.remainingSeconds === "number") {
        setServerEndLocalTargetMs(Date.now() + data.remainingSeconds * 1000);
        setRemainingSec(data.remainingSeconds);
      }

      if (Array.isArray(data.messages)) {
        setMessages((prev) => {
          if (data.messages.length !== prev.length ||
              data.messages.at(-1)?.id !== prev.at(-1)?.id) return data.messages;
          // Refresh expiring audio URLs sparingly so playing audio is not reset on every poll.
          const now = Date.now();
          const refresh = prev.some((m, i) => m.voiceUrl &&
            m.voiceUrl !== data.messages[i].voiceUrl &&
            Number(new URL(m.voiceUrl, location.origin).searchParams.get("exp")) <= now);
          return refresh ? data.messages : prev;
        });
      }
    } catch {
      if (id === syncId.current) setOffline(true);
    } finally {
      if (id === syncId.current) polling.current = false;
    }
  }, [roomId, durationMinutes, router]);

  useEffect(() => {
    syncWithServer();
    const syncTimer = setInterval(() => {
      if (!polling.current) void syncWithServer();
    }, 1200);
    return () => { clearInterval(syncTimer); syncId.current++; };

  }, [syncWithServer]);

  useEffect(() => {
    const timer = setInterval(() => {
      const diffSec = Math.max(
        0,
        Math.ceil((serverEndLocalTargetMs - Date.now()) / 1000)
      );
      setRemainingSec(diffSec);
      if (diffSec <= 0) {
        clearInterval(timer);
        fetch(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "timeout" }),
        }).finally(() => {
          router.replace(`/farewell?reason=timeout&duration=${durationMinutes}`);
        });
      }
    }, 500);
    return () => clearInterval(timer);
  }, [serverEndLocalTargetMs, roomId, durationMinutes, router]);

  const voice = useVoiceDraft(roomId, syncWithServer);
  const jumpToLatest = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    following.current = true;
    setUnread(false);
  }, []);
  const lastId = messages.at(-1)?.id;
  useEffect(() => {
    if (following.current) jumpToLatest();
    else if (lastId) setUnread(true);
  }, [lastId, jumpToLatest]);

  const formatTime = (totalSec: number) => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const handleSendText = async (e: FormEvent) => {
    e.preventDefault();
    setSendError(null);
    const trimmed = inputText.trim();
    if (!trimmed || busy.current || remainingSec <= 0) return;
    busy.current = true;
    setSending(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "text", text: trimmed }),
          signal: AbortSignal.timeout(10000),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSendError(data.error || "发送失败");
        return;
      }
      setInputText(draft => draft === inputText ? "" : draft);
      following.current = true;
      void syncWithServer();
    } catch {
      setSendError("未确认送达，已保留草稿。请检查对话后再决定是否重发。");
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  const handleLeaveRoom = async () => {
    await fetch(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "self_left" }),
    }).catch(() => {});
    router.replace(`/farewell?reason=self_left&duration=${durationMinutes}`);
  };

  const handleReportRoom = async () => {
    if (reporting) return;
    setReportError("");
    setReporting(true);
    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: reportCategory }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || !(await response.json()).ok) throw new Error("REPORT");
      router.replace(`/farewell?reason=reported&duration=${durationMinutes}`);
    } catch {
      setReportError("未确认举报成功，请检查网络后重试。");
      setReporting(false);
    }
  };

  const timerColorClass =
    remainingSec <= 15
      ? "text-once-critical"
      : remainingSec <= 60
      ? "text-once-warn"
      : "text-once-calm";

  return (
    <div className="flex-1 flex flex-col h-full relative">
      {/* 顶部权威倒计时栏 */}
      <div className="px-4 py-2.5 bg-once-canvas/90 border-b border-once-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${offline ? "bg-once-warn" : "bg-once-calm"}`}
            aria-hidden
          />
          <div>
            <div className="text-xs font-medium text-once-primary font-mono">
              {partnerAlias}
            </div>
            <div className="text-[10px] text-once-muted">
              {offline ? "连接中断，正在重试" : "仅此一次的相遇"}
            </div>
          </div>
        </div>

        <div
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-once-surface border border-once-border"
          title="基于服务端权威时钟同步，修改客户端系统时间无效"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              remainingSec <= 15
                ? "bg-once-critical animate-ping"
                : remainingSec <= 60
                ? "bg-once-warn animate-pulse"
                : "bg-once-calm"
            }`}
          />
          <span
            className={`tabular-timer text-sm font-semibold ${timerColorClass}`}
          >
            {formatTime(remainingSec)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="px-2 py-1 rounded-lg text-xs text-once-critical hover:bg-once-critical/15 transition-colors"
          >
            举报/屏蔽
          </button>
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="px-2 py-1 rounded-lg text-xs text-once-secondary hover:text-once-primary hover:bg-once-elevated transition-colors"
          >
            离开
          </button>
        </div>
      </div>

      {remainingSec <= 60 && (
        <div className="px-4 py-2 bg-once-warn/15 border-b border-once-warn/30 text-xs text-once-warn flex items-center justify-between">
          <span>⏳ 对话还剩 {remainingSec} 秒。</span>
          <span className="font-mono text-[11px]">不可延时</span>
        </div>
      )}

      {/* 消息流区域 */}
      <div ref={listRef} role="log" aria-label="聊天消息" onScroll={(e) => {
        const el = e.currentTarget;
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 44;
        if (following.current) setUnread(false);
      }} className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[min(54dvh,430px)]">
        <div className="text-center my-1">
          <span className="inline-block px-3 py-1 rounded-full bg-once-canvas border border-once-border text-[11px] text-once-muted">
            对话结束后无法回看。请保护个人隐私。
          </span>
        </div>

        {messages.map((msg) => {
          const isMe = msg.sender === "me";
          return (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[85%] ${
                isMe ? "items-end ml-auto" : "items-start"
              }`}
            >
              {msg.type === "text" ? (
                <div
                  className={
                    isMe
                      ? "px-3.5 py-2.5 rounded-2xl rounded-br-sm bg-once-accent/20 border border-once-accent/40 text-sm text-once-primary leading-relaxed break-words whitespace-pre-wrap max-w-full"
                      : "px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-once-canvas border border-once-border text-sm text-once-primary leading-relaxed break-words whitespace-pre-wrap max-w-full"
                  }
                >
                  {msg.text}
                </div>
              ) : (
                <div
                  className={
                    isMe
                      ? "px-3.5 py-2.5 rounded-2xl rounded-br-sm bg-once-accent/20 border border-once-accent/40 flex flex-col gap-1.5"
                      : "px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-once-canvas border border-once-border flex flex-col gap-1.5"
                  }
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono text-once-primary">
                      🎙️ 语音 ({msg.voiceDurationSec || 1}s)
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-once-surface text-once-accent">
                      仅限本房间
                    </span>
                  </div>
                  {msg.voiceUrl && (
                    <audio
                      controls
                      preload="none"
                      src={msg.voiceUrl}
                      className="h-8 max-w-[210px]"
                    />
                  )}
                </div>
              )}
              <span className="text-[10px] font-mono text-once-muted mt-1 px-1">
                {isMe ? "你" : partnerAlias}
              </span>
            </div>
          );
        })}
        {!messages.length && (
          <div className="pt-6 flex flex-col items-center gap-2">
            <p className="text-xs text-once-muted mb-1">选一句开场白，编辑后再发送</p>
            {["今天有什么小事让你开心？", "如果明天放假，你会去哪儿？", "最近在单曲循环哪首歌？"].map(text =>
              <button type="button" key={text} disabled={!!inputText || sending}
                className="rounded-xl px-3 py-2 border border-once-border text-sm text-once-secondary disabled:opacity-40"
                onClick={() => { setInputText(text); composer.current?.focus(); }}>{text}</button>
            )}
          </div>
        )}
      </div>

      <div className="p-3 bg-once-surface border-t border-once-border">
        {unread && <button type="button" onClick={jumpToLatest}
          className="block mx-auto text-xs mb-2 text-once-accent">有新消息 ↓ 跳到最新</button>}
        {(sendError || voice.error) && (
          <div role="alert" className="mb-2 text-xs text-once-critical px-2">{sendError || voice.error}</div>
        )}
        {voice.phase !== "idle" && (
          <div className="mb-2 p-2 rounded-xl bg-once-elevated flex items-center gap-2 text-xs">
            <span role="status" className="flex-1">
              {voice.phase === "permission" ? "等待麦克风授权" :
                voice.phase === "sending" ? "正在发送…" :
                voice.phase === "ready" ? `已录好 ${voice.seconds} 秒` : `录音中 · ${voice.seconds} / 60 秒`}
            </span>
            <button type="button" className="p-2" disabled={voice.phase === "sending"} onClick={voice.cancel}>取消</button>
            {voice.phase === "recording" && <button type="button" className="p-2 text-once-accent" onClick={voice.stop}>停止录音</button>}
            {voice.phase === "ready" && <button type="button" className="p-2 text-once-accent" disabled={sending} onClick={voice.send}>发送语音</button>}
          </div>
        )}
        <form onSubmit={handleSendText} className="flex items-center gap-2">
          <button type="button" disabled={voice.phase !== "idle" || remainingSec <= 5}
            onClick={() => { setSendError(null); void voice.start(); }}
            className="p-2.5 rounded-xl bg-once-elevated border border-once-border text-once-secondary disabled:opacity-40 text-xs shrink-0">
            语音
          </button>
          <textarea ref={composer} rows={2} maxLength={500} value={inputText}
            onChange={(e) => { setInputText(e.target.value); setSendError(null); }}
            onKeyDown={e => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
              e.preventDefault();
              if (!e.repeat) e.currentTarget.form?.requestSubmit();
            }}
            aria-label="输入消息" placeholder="说点什么…"
            className="min-w-0 flex-1 resize-none bg-once-canvas border border-once-border rounded-xl px-3 py-2 text-base sm:text-sm text-once-primary placeholder:text-once-muted focus:outline-none focus:border-once-accent"
          />
          <button type="submit" disabled={!inputText.trim() || sending || remainingSec <= 0 || voice.phase === "sending"}
            className="px-4 py-2.5 rounded-xl bg-once-accent hover:bg-once-accentHover disabled:opacity-40 text-white font-semibold text-xs transition-colors shrink-0">
            {sending ? "发送中" : "发送"}
          </button>
        </form>
        {inputText.length > 400 && <div className="pt-1 text-right text-xs text-once-muted">{inputText.length} / 500</div>}
      </div>

      {/* 举报弹窗 */}
      {showReportModal && (
        <div className="absolute inset-0 z-20 bg-once-canvas/85 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full bg-once-surface border border-once-border rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-once-critical">
                举报并立即终止对话
              </h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="text-xs text-once-secondary hover:text-once-primary"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-once-secondary leading-relaxed">
              举报成功后双方无法继续对话。相关消息和语音将保留供审核，最长 14 天。
            </p>
            <div className="space-y-2 text-xs">
              {[
                { id: "harassment", label: "骚扰、辱骂或仇恨言论" },
                { id: "illegal_or_nsfw", label: "色情低俗或违法违规语音/文字" },
                { id: "spam_or_scam", label: "垃圾广告、外链导流或诈骗诱导" },
              ].map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-once-canvas border border-once-border cursor-pointer"
                >
                  <input
                    type="radio"
                    name="reportCategory"
                    value={item.id}
                    checked={reportCategory === item.id}
                    onChange={() =>
                      setReportCategory(item.id as ReportCategory)
                    }
                    className="accent-rose-400"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            {reportError && <p role="alert" className="text-xs text-once-critical">{reportError}</p>}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-once-elevated text-once-secondary text-xs font-medium"
              >
                取消
              </button>
              <button
                type="button"
                disabled={reporting} onClick={handleReportRoom}
                className="flex-1 py-2.5 rounded-xl bg-once-critical text-slate-950 font-semibold text-xs"
              >
                {reporting ? "举报提交中…" : "确认举报并离开"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatRoomPage() {
  const params = useParams<{ roomId: string }>();
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-xs text-once-secondary">
          正在同步服务端房间倒计时…
        </div>
      }
    >
      <ChatRoomContent key={String(params.roomId)} />
    </Suspense>
  );
}
