"use client";
import { useEffect, useState } from "react";
import { estimateSeconds, LANGUAGES } from "@/lib/script";
import { api, Button, Card, Field, inputCls, Spinner } from "../ui";
import { type LlmProviderInfo, type Scene, type Script, type Voiced, type VoiceRef, voiceSig } from "./types";

const newSceneId = () => Math.random().toString(36).slice(2, 10);

type Props = {
  projectId: string;
  script: Script;
  setScript: (s: Script) => void;
  voice: VoiceRef;
  voiced: Record<string, Voiced>;
  voicing: Set<string>;
  onVoice: (sceneId: string) => void;
  llmProviders: LlmProviderInfo[];
  styleHint?: string;
};

export function ScriptPanel({ projectId, script, setScript, voice, voiced, voicing, onVoice, llmProviders, styleHint }: Props) {
  const [showGen, setShowGen] = useState(script.scenes.every((s) => !s.say.trim()));
  const update = (id: string, patch: Partial<Scene>) => setScript({ ...script, scenes: script.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= script.scenes.length) return;
    const scenes = [...script.scenes];
    [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
    setScript({ ...script, scenes });
  };
  const remove = (id: string) => script.scenes.length > 1 && setScript({ ...script, scenes: script.scenes.filter((s) => s.id !== id) });
  const add = (after?: number) => {
    const scenes = [...script.scenes];
    scenes.splice(after === undefined ? scenes.length : after + 1, 0, { id: newSceneId(), say: "", heading: "" });
    setScript({ ...script, scenes });
  };

  return (
    <Card
      title="Script"
      actions={
        <>
          <select className={`${inputCls} w-auto py-1 text-xs`} value={script.language} onChange={(e) => setScript({ ...script, language: e.target.value })} aria-label="Script language">
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
          <Button size="sm" variant={showGen ? "secondary" : "primary"} onClick={() => setShowGen(!showGen)}>{showGen ? "Hide AI writer" : "✦ Write with AI"}</Button>
        </>
      }
    >
      {showGen && <Generator projectId={projectId} script={script} providers={llmProviders} styleHint={styleHint} onScript={(s) => { setScript(s); setShowGen(false); }} />}

      <ol className="space-y-3">
        {script.scenes.map((s, i) => {
          const v = voiced[s.id];
          const fresh = v && v.sig === voiceSig(voice, s.say);
          const secs = fresh ? v.duration : estimateSeconds(s.say);
          return (
            <li key={s.id} className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="font-mono text-xs font-medium text-accent">{String(i + 1).padStart(2, "0")}</span>
                <span className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${fresh ? "bg-zinc-900 text-white" : "bg-zinc-200 text-zinc-600"}`} title={fresh ? "Voiced length" : "Estimated length"}>
                  {secs ? `${secs.toFixed(1)} s` : "—"}{fresh ? "" : " est."}
                </span>
                <div className="ml-auto flex items-center gap-1">
                  <Button size="sm" variant="ghost" disabled={!s.say.trim() || voicing.has(s.id)} onClick={() => (fresh ? new Audio(v.url).play() : onVoice(s.id))} title={fresh ? "Play" : "Voice this scene"}>
                    {voicing.has(s.id) ? <Spinner /> : fresh ? "▶ Play" : "🎙 Voice"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</Button>
                  <Button size="sm" variant="ghost" onClick={() => move(i, 1)} disabled={i === script.scenes.length - 1} aria-label="Move down">↓</Button>
                  <Button size="sm" variant="ghost" onClick={() => add(i)} aria-label="Add a scene after this one">＋</Button>
                  <Button size="sm" variant="danger" onClick={() => remove(s.id)} disabled={script.scenes.length === 1} aria-label="Delete scene">✕</Button>
                </div>
              </div>
              <textarea className={`${inputCls} dev min-h-[64px] resize-y`} placeholder="Narration: what the voice says" value={s.say} onChange={(e) => update(s.id, { say: e.target.value.slice(0, 800) })} />
              <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr]">
                <input className={`${inputCls} dev`} placeholder="On-screen heading (2–6 words)" value={s.heading ?? ""} onChange={(e) => update(s.id, { heading: e.target.value.slice(0, 140) })} />
                <input className={`${inputCls} dev`} placeholder="Highlight word" value={s.accent ?? ""} onChange={(e) => update(s.id, { accent: e.target.value.slice(0, 48) })} />
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input className={`${inputCls} dev`} placeholder="Labels, comma separated (max 4)" value={(s.labels ?? []).join(", ")} onChange={(e) => update(s.id, { labels: e.target.value.split(",").map((x) => x.trimStart().slice(0, 48)).slice(0, 4).filter((x, k, a) => x || k === a.length - 1) })} />
                <input className={`${inputCls} dev`} placeholder="Subtitle text, if different (e.g. digits)" value={s.caption ?? ""} onChange={(e) => update(s.id, { caption: e.target.value.slice(0, 800) || undefined })} />
              </div>
            </li>
          );
        })}
      </ol>
      <Button className="mt-3" onClick={() => add()}>+ Add scene</Button>
    </Card>
  );
}

function Generator({ projectId, script, providers, styleHint, onScript }: { projectId: string; script: Script; providers: LlmProviderInfo[]; styleHint?: string; onScript: (s: Script) => void }) {
  const usable = providers.filter((p) => p.configured);
  const [provider, setProvider] = useState(usable[0]?.id ?? "");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [modelsErr, setModelsErr] = useState<string | null>(null);
  const [brief, setBrief] = useState("");
  const [language, setLanguage] = useState(script.language);
  const [seconds, setSeconds] = useState(45);
  const [tone, setTone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!provider) return;
    setModels([]); setModel(""); setModelsErr(null);
    api<{ models: string[]; defaultModel: string }>(`/api/llm/models?provider=${provider}`)
      .then((r) => { setModels(r.models); setModel(r.defaultModel || r.models[0] || ""); })
      .catch((e) => setModelsErr(e.message));
  }, [provider]);

  if (!usable.length) {
    return <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">No AI model is set up on this server yet. Add ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY or OLLAMA_BASE_URL to the server's environment, or write the script by hand below.</p>;
  }

  async function go() {
    const hasContent = script.scenes.some((s) => s.say.trim());
    if (hasContent && !confirm("Replace the current script with a new one?")) return;
    setBusy(true); setError(null);
    try {
      const r = await api<{ script: Script }>(`/api/projects/${projectId}/generate`, { method: "POST", json: { provider, model, brief, language, seconds, tone: tone || undefined, styleHint } });
      onScript(r.script);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-5 space-y-3 rounded-lg border border-accent/30 bg-orange-50/40 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Model provider">
          <select className={inputCls} value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)}>
            {usable.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Model" hint={modelsErr ?? undefined}>
          {models.length ? (
            <select className={inputCls} value={model} onChange={(e) => setModel(e.target.value)}>{models.map((m) => <option key={m}>{m}</option>)}</select>
          ) : (
            <input className={inputCls} value={model} placeholder={modelsErr ? "Type a model name" : "Loading models…"} onChange={(e) => setModel(e.target.value)} />
          )}
        </Field>
      </div>
      <Field label="What is the reel about?" hint="A topic, key points, facts to include, who it's for.">
        <textarea className={`${inputCls} dev min-h-[90px]`} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="e.g. Why a pressure cooker whistles: the gasket seals it, pressure raises the boiling point to about 120 °C, the weight lifts and lets steam out, never force the lid open." />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Language">
          <select className={inputCls} value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
        </Field>
        <Field label={`Length: about ${seconds} s`}>
          <input type="range" min={15} max={90} step={5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-[#ff4d1a]" />
        </Field>
        <Field label="Tone (optional)"><input className={inputCls} value={tone} onChange={(e) => setTone(e.target.value)} placeholder="friendly, calm, devotional…" /></Field>
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <Button variant="primary" disabled={busy || brief.trim().length < 3 || !model} onClick={go}>{busy ? <><Spinner /> Writing…</> : "Generate script"}</Button>
    </div>
  );
}
