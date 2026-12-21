"use client";
import posthog from "posthog-js";
import { posthogEnabled } from "./posthog-config";

export type ClientEvent = "download" | "upgrade_click" | "example_render" | "share_on";

/** A product event from the browser; nothing happens without a PostHog key. */
export function trackClient(event: ClientEvent, properties: Record<string, unknown> = {}): void {
  if (posthogEnabled) posthog.capture(event, properties);
}
