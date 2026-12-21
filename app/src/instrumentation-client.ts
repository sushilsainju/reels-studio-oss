import posthog from "posthog-js";
import { POSTHOG_KEY, posthogEnabled, posthogUiHost } from "@/lib/posthog-config";

if (posthogEnabled) {
  posthog.init(POSTHOG_KEY, {
    api_host: "/ingest", // proxied by next.config, so blockers don't drop it and no third-party cookie host
    ui_host: posthogUiHost,
    defaults: "2026-08-30",
    person_profiles: "identified_only",
    capture_exceptions: true,
    autocapture: false,
    capture_performance: { web_vitals: false },
    session_recording: { maskAllInputs: true, maskTextSelector: "textarea" },
  });
}
