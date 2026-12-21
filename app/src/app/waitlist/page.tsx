import type { Metadata } from "next";
import { WaitlistForm } from "@/components/WaitlistForm";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `Waitlist · ${BRAND_NAME}` };

export default function Page() { return <WaitlistForm />; }
