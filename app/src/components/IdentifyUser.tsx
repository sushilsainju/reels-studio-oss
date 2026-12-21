"use client";
import posthog from "posthog-js";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { posthogEnabled } from "@/lib/posthog-config";

/** Ties browser events to the signed-in user's id (never the email), so they join the server's events. */
export function IdentifyUser() {
  const { data } = authClient.useSession();
  const id = data?.user.id;
  useEffect(() => { if (posthogEnabled && id) posthog.identify(id); }, [id]);
  return null;
}
