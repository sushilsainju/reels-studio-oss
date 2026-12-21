import { AuthForm } from "@/components/AuthForm";
import { InviteGate } from "@/components/InviteGate";
import { googleEnabled } from "@/lib/env";
import { currentSignupGate } from "@/lib/invites";

export const dynamic = "force-dynamic"; // read GOOGLE_*, SIGNUP_ENABLED and this month's sign-ups at request time

export default async function Page({ searchParams }: { searchParams: Promise<{ invite?: string }> }) {
  const gate = await currentSignupGate();
  if (gate === "invite") return <InviteGate initialCode={(await searchParams).invite?.slice(0, 40)} googleEnabled={googleEnabled()} full={(process.env.SIGNUP_ENABLED ?? "1") !== "invite"} />;
  return <AuthForm mode="signup" googleEnabled={googleEnabled()} />;
}
