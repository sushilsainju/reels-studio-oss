import { AuthForm } from "@/components/AuthForm";

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return <AuthForm mode="login" notice={reset ? "पासवर्ड बदलियो। नयाँ पासवर्डले साइन इन गर्नुहोस्। / Password changed. Sign in with your new password." : undefined} />;
}
