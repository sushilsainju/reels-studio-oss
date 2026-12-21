import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/env";

const GOOGLE_ERRORS: Record<string, string> = {
  account_not_linked: "यो इमेलको खाता पहिल्यै छ तर पुष्टि भएको छैन। पहिले इमेलको लिंक खोल्नुहोस्, अनि Google बाट साइन इन गर्नुहोस्। / An account with this email exists but isn't confirmed yet. Open the link we emailed, then sign in with Google.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string; error?: string }> }) {
  const { reset, error } = await searchParams;
  return (
    <AuthForm
      mode="login"
      googleEnabled={googleEnabled()}
      notice={reset ? "पासवर्ड बदलियो। नयाँ पासवर्डले साइन इन गर्नुहोस्। / Password changed. Sign in with your new password." : undefined}
      error={error ? GOOGLE_ERRORS[error] ?? "Google बाट साइन इन हुन सकेन। फेरि प्रयास गर्नुहोस्। / Google sign-in didn't work. Please try again." : undefined}
    />
  );
}
