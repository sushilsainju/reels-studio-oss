"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "../Header";
import { useT } from "../i18n";
import { api, Button, inputCls, Spinner } from "../ui";
import { RenderPanel } from "./RenderPanel";
import { ScriptPanel } from "./ScriptPanel";
import { StylePanel } from "./StylePanel";
import { TimelinePanel } from "./TimelinePanel";
import { VoicePanel } from "./VoicePanel";
import { type LlmProviderInfo, type ProjectSettings, type RenderDto, type Script, type StyleInfo, type Voiced, type VoiceInfo, type VoiceProvider, voiceSig } from "./types";

type Props = {
  email: string;
  project: { id: string; script: Script; settings: ProjectSettings };
  styles: StyleInfo[];
  voices: VoiceInfo[];
  voiceProviders: VoiceProvider[];
  llmProviders: LlmProviderInfo[];
};

export function Editor({ email, project, styles, voices, voiceProviders, llmProviders }: Props) {
  const t = useT();
  const [script, setScript] = useState<Script>(project.script);
  const [settings, setSettings] = useState<ProjectSettings>(project.settings);
  const [save, setSave] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [voiced, setVoiced] = useState<Record<string, Voiced>>({});
  const [voicing, setVoicing] = useState<Set<string>>(new Set());
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [renders, setRenders] = useState<RenderDto[]>([]);
  const first = useRef(true);
  const latest = useRef({ script, settings });
  latest.current = { script, settings };

  // autosave
  const doSave = useCallback(async () => {
    setSave("saving");
    try {
      await api(`/api/projects/${project.id}`, { method: "PATCH", json: { script: latest.current.script, settings: latest.current.settings } });
      setSave("saved"); setSaveError(null);
    } catch (e) {
      setSave("error"); setSaveError(e instanceof Error ? e.message : String(e));
    }
  }, [project.id]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSave("dirty");
    const t = setTimeout(doSave, 800);
    return () => clearTimeout(t);
  }, [script, settings, doSave]);

  // renders: load, then poll while any is active
  const loadRenders = useCallback(async () => {
    const r = await api<{ renders: RenderDto[] }>(`/api/projects/${project.id}/renders`).catch(() => null);
    if (r) setRenders(r.renders);
  }, [project.id]);
  useEffect(() => { loadRenders(); }, [loadRenders]);
  const active = renders.some((r) => ["queued", "running", "canceling"].includes(r.status));
  useEffect(() => {
    if (!active) return;
    const t = setInterval(loadRenders, 2000);
    return () => clearInterval(t);
  }, [active, loadRenders]);

  const style = styles.find((s) => s.id === settings.styleId);

  /** Voices the given scenes (or every scene whose take is out of date) and records their lengths. */
  const voiceScenes = useCallback(async (ids?: string[]) => {
    const { script: sc, settings: st } = latest.current;
    const todo = sc.scenes.filter((s) => s.say.trim() && (!ids || ids.includes(s.id)) && voiced[s.id]?.sig !== voiceSig(st.voice, s.say));
    if (!todo.length) return;
    setVoiceError(null);
    setVoicing((v) => new Set([...v, ...todo.map((s) => s.id)]));
    try {
      const r = await api<{ lines: Record<string, { duration: number; url: string }> }>("/api/voice-lines", { method: "POST", json: { voice: st.voice, lines: todo.map((s) => ({ id: s.id, text: s.say })) } });
      setVoiced((prev) => {
        const next = { ...prev };
        for (const s of todo) if (r.lines[s.id]) next[s.id] = { sig: voiceSig(st.voice, s.say), ...r.lines[s.id] };
        return next;
      });
    } catch (e) {
      setVoiceError(e instanceof Error ? e.message : String(e));
    } finally {
      setVoicing((v) => { const n = new Set(v); todo.forEach((s) => n.delete(s.id)); return n; });
    }
  }, [voiced]);

  // pick up takes that already exist (earlier voicing or renders) without generating anything new
  const voiceKey = `${settings.voice.provider}/${settings.voice.id}/${settings.voice.rate}`;
  const doneCount = renders.filter((r) => r.status === "done").length;
  useEffect(() => {
    const { script: sc, settings: st } = latest.current;
    const lines = sc.scenes.filter((s) => s.say.trim()).map((s) => ({ id: s.id, text: s.say }));
    if (!lines.length) return;
    api<{ lines: Record<string, { duration: number; url: string }> }>("/api/voice-lines", { method: "POST", json: { voice: st.voice, lines, cacheOnly: true } })
      .then((r) => setVoiced((prev) => {
        const next = { ...prev };
        for (const s of sc.scenes) if (r.lines[s.id]) next[s.id] = { sig: voiceSig(st.voice, s.say), ...r.lines[s.id] };
        return next;
      }))
      .catch(() => {});
  }, [voiceKey, doneCount]);

  const startRender = useCallback(async () => {
    await doSave();
    const r = await api<{ render: RenderDto }>(`/api/projects/${project.id}/renders`, { method: "POST" });
    setRenders((prev) => [r.render, ...prev]);
  }, [doSave, project.id]);

  const saveLabel = useMemo(() => ({ saved: t.editor.top.saved, dirty: t.editor.top.dirty, saving: t.editor.top.saving, error: t.editor.top.notSaved })[save], [save, t]);

  return (
    <>
      <Header email={email}>
        <Link href="/projects" className="whitespace-nowrap text-sm text-zinc-600 hover:text-zinc-900">{t.editor.top.back}</Link>
        <input
          className={`${inputCls} dev max-w-md border-transparent bg-transparent text-base font-semibold hover:border-zinc-300`}
          value={script.title}
          onChange={(e) => setScript({ ...script, title: e.target.value.slice(0, 160) })}
          aria-label={t.editor.top.titleLabel}
        />
        <span role="status" className={`items-center gap-1 whitespace-nowrap text-xs ${save === "error" ? "flex text-red-600" : "hidden text-zinc-600 sm:flex"}`} title={saveError ?? undefined}>
          {save === "saving" && <Spinner />}{saveLabel}
        </span>
        {save === "error" && <Button size="sm" onClick={doSave}>{t.editor.top.retry}</Button>}
      </Header>

      <main className="mx-auto grid max-w-[1400px] gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-5">
          <TimelinePanel script={script} voice={settings.voice} voiced={voiced} voicing={voicing} error={voiceError} onVoiceAll={() => voiceScenes()} />
          <ScriptPanel
            projectId={project.id}
            script={script}
            setScript={setScript}
            voice={settings.voice}
            voiced={voiced}
            voicing={voicing}
            onVoice={(id) => voiceScenes([id])}
            llmProviders={llmProviders}
            styleHint={style?.scriptHint}
          />
        </div>
        <div className="space-y-5">
          <RenderPanel projectId={project.id} title={script.title} settings={settings} setSettings={setSettings} style={style} renders={renders} onRender={startRender} onCancel={async (id) => { await api(`/api/renders/${id}/cancel`, { method: "POST" }); loadRenders(); }} />
          <StylePanel styles={styles} value={settings.styleId} onChange={(styleId) => setSettings({ ...settings, styleId })} kitId={settings.brandKitId} onKit={(brandKitId) => setSettings({ ...settings, brandKitId })} />
          <VoicePanel voices={voices} providers={voiceProviders} value={settings.voice} language={script.language} onChange={(voice) => setSettings({ ...settings, voice })} />
        </div>
      </main>
    </>
  );
}
