"use client";
import { useEffect, useRef, useState } from "react";
import { estimateSeconds } from "@/lib/script";
import { GAP, LEAD, TAIL } from "@/lib/timeline";
import { Button, Card, fmtTime, Spinner } from "../ui";
import { type Script, type Voiced, type VoiceRef, voiceSig } from "./types";

const COLORS = ["#ff4d1a", "#141414", "#5a5955", "#ff8a5c", "#3f3f46", "#a1a1aa"];

/** The reel on a clock: one block per scene, from voiced lengths where known and estimates elsewhere. Plays the voice-over in order. */
export function TimelinePanel({ script, voice, voiced, voicing, error, onVoiceAll }: { script: Script; voice: VoiceRef; voiced: Record<string, Voiced>; voicing: Set<string>; error: string | null; onVoiceAll: () => void }) {
  let cursor = LEAD;
  let estimated = false;
  const blocks = script.scenes.map((s) => {
    const v = voiced[s.id];
    const fresh = !!v && v.sig === voiceSig(voice, s.say);
    if (!fresh && s.say.trim()) estimated = true;
    const d = fresh ? v.duration : s.say.trim() ? estimateSeconds(s.say) : 2.5;
    const b = { id: s.id, start: cursor, d, fresh, url: fresh ? v.url : null, heading: s.heading || s.say.slice(0, 40) };
    cursor += d + GAP;
    return b;
  });
  const total = cursor - GAP + TAIL;
  const allFresh = !estimated;

  const [playing, setPlaying] = useState(false);
  const [head, setHead] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const stopRef = useRef(false);
  useEffect(() => () => { stopRef.current = true; audio.current?.pause(); }, []);

  async function play() {
    if (playing) { stopRef.current = true; audio.current?.pause(); setPlaying(false); setHead(null); return; }
    stopRef.current = false; setPlaying(true);
    for (const b of blocks) {
      if (stopRef.current) break;
      if (!b.url) continue;
      await new Promise<void>((resolve) => {
        const a = new Audio(b.url!);
        audio.current = a;
        let raf = 0;
        const tick = () => { setHead(b.start + a.currentTime); raf = requestAnimationFrame(tick); };
        a.onended = () => { cancelAnimationFrame(raf); setTimeout(resolve, GAP * 1000); };
        a.onerror = () => { cancelAnimationFrame(raf); resolve(); };
        a.onpause = () => { if (stopRef.current) { cancelAnimationFrame(raf); resolve(); } };
        a.play().then(() => { raf = requestAnimationFrame(tick); }).catch(() => resolve());
      });
    }
    setPlaying(false); setHead(null);
  }

  return (
    <Card
      title="Timeline"
      actions={
        <>
          <span className={`font-mono text-xs ${total > 90 ? "text-red-600" : "text-zinc-600"}`}>{fmtTime(total)}{allFresh ? "" : " est."}</span>
          <Button size="sm" onClick={onVoiceAll} disabled={voicing.size > 0 || allFresh}>{voicing.size ? <><Spinner /> Voicing…</> : allFresh ? "All voiced" : "🎙 Voice all scenes"}</Button>
          <Button size="sm" variant="primary" onClick={play} disabled={!playing && !blocks.some((b) => b.url)}>{playing ? "■ Stop" : "▶ Play voice-over"}</Button>
        </>
      }
    >
      <div className="relative h-16 w-full overflow-hidden rounded-lg bg-zinc-100">
        {blocks.map((b, i) => (
          <div
            key={b.id}
            title={`${i + 1}. ${b.heading} (${b.d.toFixed(1)} s${b.fresh ? "" : ", estimated"})`}
            className={`absolute top-2 bottom-2 flex items-center overflow-hidden rounded-md px-2 text-[11px] font-medium text-white ${b.fresh ? "" : "opacity-60 outline outline-1 outline-dashed outline-white/70"}`}
            style={{ left: `${(b.start / total) * 100}%`, width: `${(b.d / total) * 100}%`, background: COLORS[i % COLORS.length] }}
          >
            <span className="dev truncate">{i + 1}. {b.heading}</span>
          </div>
        ))}
        {head !== null && <div className="absolute top-0 bottom-0 w-0.5 bg-blue-600" style={{ left: `${(head / total) * 100}%` }} />}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <span key={f}>{fmtTime(total * f)}</span>)}
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        {total > 90 ? "Over 90 s: Facebook Page reels are capped at 90 seconds. Shorten the narration." : allFresh ? "Lengths come from the voiced takes." : "Dashed scenes use estimated lengths. Voice them to see the real timing."}
      </p>
      {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </Card>
  );
}
