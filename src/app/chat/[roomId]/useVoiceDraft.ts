import { useCallback, useEffect, useRef, useState } from "react";

type Take = { audio: Blob; seconds: number };
type Phase = "idle" | "permission" | "recording" | "stopping" | "ready" | "sending";

// An unfinished recording stays in memory only. Stopping never sends it.
export function useVoiceDraft(roomId: string, sync: () => Promise<void>) {
  const current = useRef<MediaRecorder | null>(null);
  const generation = useRef(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [error, setError] = useState("");
  const sending = useRef(false);

  const release = useCallback(() => {
    generation.current++;
    const rec = current.current;
    current.current = null;
    if (!rec) return;
    rec.onstop = rec.ondataavailable = rec.onerror = null;
    if (rec.state !== "inactive") rec.stop();
    rec.stream.getTracks().forEach(t => t.stop());
  }, []);

  useEffect(() => release, [release, roomId]);

  function cancel() {
    release();
    setPhase("idle");
    setTake(null);
    setSeconds(0);
    setError("");
  }

  function stop() {
    const rec = current.current;
    if (rec && rec.state === "recording") {
      setPhase("stopping");
      rec.stop();
    }
  }

  async function start() {
    if (phase !== "idle") return;
    const id = ++generation.current;
    setPhase("permission");
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (generation.current !== id) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      const mimeType = ["audio/webm", "audio/mp4", "audio/ogg"].find(
        type => MediaRecorder.isTypeSupported(type)
      );
      if (!mimeType) throw new Error("UNSUPPORTED");
      const rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48000 });
      current.current = rec;
      const parts: Blob[] = [];
      const started = performance.now();
      rec.ondataavailable = e => {
        if (e.data.size > 0) parts.push(e.data);
      };
      rec.onerror = () => {
        cancel();
        setError("录音中断，请重新录制。");
      };
      rec.onstop = () => {
        rec.stream.getTracks().forEach(t => t.stop());
        if (id !== generation.current) return;
        current.current = null;
        const audio = new Blob(parts, { type: mimeType });
        if (!audio.size || audio.size > 1.5 * 1024 * 1024) {
          cancel();
          setError("录音为空或文件过大，请缩短后重录。");
          return;
        }
        const duration = Math.min(60, Math.max(1, Math.round((performance.now() - started) / 1000)));
        setTake({ audio, seconds: duration });
        setPhase("ready");
      };
      rec.start();
      setPhase("recording");
    } catch {
      stream?.getTracks().forEach(t => t.stop());
      if (id !== generation.current) return;
      cancel();
      setError("无法录音，请检查麦克风权限或改用文字。");
    }
  }

  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => setSeconds(s => Math.min(s + 1, 60)), 1000);
    const limit = setTimeout(stop, 60000);
    return () => { clearInterval(timer); clearTimeout(limit); };
  }, [phase]);

  async function send() {
    if (!take || sending.current || phase !== "ready") return;
    sending.current = true;
    setPhase("sending");
    setError("");
    const form = new FormData();
    form.append("audio", take.audio, "voice." + take.audio.type.split("/")[1]);
    form.append("durationSec", String(take.seconds));
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/voice`, {
        method: "POST", body: form, signal: AbortSignal.timeout(15000)
      });
      if (!res.ok || !(await res.json()).ok) throw new Error("UPLOAD");
      cancel();
      await sync();
    } catch {
      setPhase("ready");
      setError("未确认语音送达。请先检查对话，再决定是否重发。");
    } finally {
      sending.current = false;
    }
  }
  return { phase, error, seconds: take?.seconds ?? seconds, start, stop, cancel, send };
}
