import { AuthForm } from "@/components/AuthForm";
import { googleEnabled } from "@/lib/env";

export const dynamic = "force-dynamic"; // read GOOGLE_* at request time, not build time

export default function Page() { return <AuthForm mode="signup" googleEnabled={googleEnabled()} />; }
