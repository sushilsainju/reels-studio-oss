import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The Azure engine against a faked Azure: request shape, SSML, caching by engine, characters reported.
describe("Azure voices", () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), "reels-tts-test-"));
  const wav = path.join(tmp, "tone.wav");
  const calls: { url: string; headers: Record<string, string>; body: string }[] = [];
  let tts: typeof import("./tts");
  let voices: typeof import("./voices");

  beforeAll(async () => {
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=f=220:d=1.2", "-ar", "24000", "-ac", "1", wav]);
    vi.stubEnv("AZURE_SPEECH_KEY", "test-key");
    vi.stubEnv("AZURE_SPEECH_REGION", "centralindia");
    vi.stubEnv("ALLOW_EDGE_VOICES", "true");
    vi.stubEnv("STORAGE_DRIVER", "local");
    vi.stubEnv("STORAGE_DIR", path.join(tmp, "storage"));
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string>, body: String(init.body) });
      return new Response(readFileSync(wav), { status: 200, headers: { "content-type": "audio/wav" } });
    });
    tts = await import("./tts");
    voices = await import("./voices");
  });
  afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); rmSync(tmp, { recursive: true, force: true }); });

  it("uses Azure for Microsoft voices when its key is set, even with Edge allowed", () => {
    expect(voices.ttsEngine("edge")).toBe("azure");
    expect(voices.ttsEngine("openai")).toBe("openai");
    expect(voices.providerAvailable("edge").ok).toBe(true);
  });

  it("escapes text and sets language and speed in the SSML", () => {
    const ssml = tts.azureSsml({ provider: "edge", id: "ne-NP-HemkalaNeural", rate: 1.1 }, " <नमस्ते> & 'hi' ");
    expect(ssml).toContain('xml:lang="ne-NP"');
    expect(ssml).toContain('<voice name="ne-NP-HemkalaNeural"><prosody rate="+10%">&lt;नमस्ते&gt; &amp; &apos;hi&apos;</prosody>');
  });

  it("voices lines through Azure once, caches them under azure/, and reports the characters", async () => {
    const voice = { provider: "edge" as const, id: "ne-NP-SagarNeural", rate: 1 };
    const lines = [{ id: "a", text: "नमस्ते।" }, { id: "b", text: "Hello there." }];
    let chars = 0;
    const out = await tts.voiceLines(voice, lines, path.join(tmp, "o1"), { onSynthesized: (n) => { chars += n; } });
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe("https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(calls[0].headers["Ocp-Apim-Subscription-Key"]).toBe("test-key");
    expect(calls[0].headers["X-Microsoft-OutputFormat"]).toBe("riff-24khz-16bit-mono-pcm");
    expect(out.a.key).toMatch(/^cache\/tts\/azure\//);
    expect(out.a.duration).toBeGreaterThan(0.5);
    expect(chars).toBe("नमस्ते।".length + "Hello there.".length);

    chars = 0;
    await tts.voiceLines(voice, lines, path.join(tmp, "o2"), { onSynthesized: (n) => { chars += n; } });
    expect(calls).toHaveLength(2);
    expect(chars).toBe(0);
  });
});
