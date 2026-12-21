import { AuthForm } from "@/components/AuthForm";
import { InviteGate } from "@/components/InviteGate";
import { env, googleEnabled } from "@/lib/env";

export const dynamic = "force-dynamic"; // read GOOGLE_* and SIGNUP_ENABLED at request time, not build time

export default async function Page({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  if (env.signupMode === "invite") return <InviteGate initialCode={(await searchParams).invite?.slice(0, 40)} googleEnabled={googleEnabled()} />;
  return <AuthForm mode="signup" googleEnabled={googleEnabled()} />;
}
