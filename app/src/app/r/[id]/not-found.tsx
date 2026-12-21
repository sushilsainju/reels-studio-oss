import Link from "next/link";
import { BRAND_NAME } from "@/lib/brand";
import { getT } from "@/lib/i18n/server";

export default async function NotShared() {
  const t = await getT();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-lg">{t.share.notFound}</p>
      <Link href="/" className="text-accent underline">{BRAND_NAME}</Link>
    </main>
  );
}
