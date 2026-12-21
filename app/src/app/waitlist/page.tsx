import type { Metadata } from "next";
import { WaitlistForm } from "@/components/WaitlistForm";
import { BRAND_NAME } from "@/lib/brand";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getT()).auth.waitlist.metaTitle} · ${BRAND_NAME}` };
}

export default function Page() { return <WaitlistForm />; }
