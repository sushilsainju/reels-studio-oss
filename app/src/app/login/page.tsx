import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/env";
import { getT } from "@/lib/i18n/server";

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string; error?: string }> }) {
  const { reset, error } = await searchParams;
  const t = await getT();
  const GOOGLE_ERRORS: Record<string, string> = { account_not_linked: t.auth.login.accountNotLinked };
  return (
    <AuthForm
      mode="login"
      googleEnabled={googleEnabled()}
      notice={reset ? t.auth.login.passwordChanged : undefined}
      error={error ? GOOGLE_ERRORS[error] ?? t.auth.login.googleFailed : undefined}
    />
  );
}
