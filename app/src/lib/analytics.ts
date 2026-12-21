import { PostHog } from "posthog-node";
import { POSTHOG_HOST, POSTHOG_KEY, posthogEnabled } from "./posthog-config";

let client: PostHog | null = null;
// flushAt 1: each event goes at once, so nothing waits in a queue when a process stops.
const ph = () => (posthogEnabled ? (client ??= new PostHog(POSTHOG_KEY, { host: POSTHOG_HOST, flushAt: 1, flushInterval: 0 })) : null);

export type ServerEvent = "sign_up" | "render_queued" | "render_done" | "render_failed" | "script_generated" | "post_created" | "post_published" | "post_failed" | "reel_shared" | "reel_remixed";

/** A product event from the server (web app or worker), keyed by user id, never email. Never throws. */
export function track(userId: string, event: ServerEvent, properties: Record<string, unknown> = {}): void {
  try {
    ph()?.capture({ distinctId: userId, event, properties: { ...properties, platform: "server" } });
  } catch (e) {
    console.error("[analytics] capture failed", e);
  }
}

/** Sends a server error to PostHog error tracking (when configured). Never throws. */
export function captureError(error: unknown, properties: Record<string, unknown> = {}, userId?: string): void {
  try {
    ph()?.captureException(error, { distinctId: userId, properties: { ...properties, platform: "server" } });
  } catch (e) {
    console.error("[analytics] exception capture failed", e);
  }
}
