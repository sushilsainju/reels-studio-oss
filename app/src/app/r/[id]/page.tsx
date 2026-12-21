import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LangSwitch } from "@/components/i18n";
import { ShareActions } from "@/components/ShareActions";
import { BRAND_NAME } from "@/lib/brand";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/http";
import { fmt } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { frameSize } from "@/lib/script";
import { sharedRender, shareUrl } from "@/lib/share";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = await sharedRender(id);
  if (!r) return { title: BRAND_NAME, robots: { index: false } };
  const t = await getT();
  const title = r.input.script.title || BRAND_NAME;
  const media = `${env.appUrl.replace(/\/$/, "")}/api/share/${id}`; // absolute: metadataBase does not apply to og:video
  return {
    title: `${title} · ${BRAND_NAME}`,
    description: fmt(t.share.madeWith, { brand: BRAND_NAME }),
    openGraph: {
      title, type: "video.other", url: shareUrl(id),
      images: r.posterKey ? [`${media}/poster`] : undefined,
      videos: [{ url: `${media}/video`, type: "video/mp4" }],
    },
    twitter: { card: "summary_large_image", title, images: r.posterKey ? [`${media}/poster`] : undefined },
  };
}

export default async function SharedReel({ params }: Props) {
  const { id } = await params;
  const [r, user, t] = await Promise.all([sharedRender(id), currentUser(), getT()]);
  if (!r) notFound();
  const [w, h] = frameSize(r.input.settings.aspect);
  const title = r.input.script.title;
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="font-mono text-xs font-medium uppercase tracking-widest text-accent">{BRAND_NAME}</Link>
        <LangSwitch />
      </header>
      <div className="grid items-start gap-8 md:grid-cols-[minmax(0,420px)_1fr]">
        <video
          src={`/api/share/${id}/video`} poster={r.posterKey ? `/api/share/${id}/poster` : undefined}
          controls playsInline preload="metadata" width={w} height={h}
          className="mx-auto h-auto max-h-[62vh] w-auto md:max-h-[80vh] max-w-full rounded-2xl bg-black shadow-lg"
          style={{ aspectRatio: `${w} / ${h}` }}
        />
        <section className="flex flex-col gap-4 md:pt-6">
          {title && <h1 className="text-3xl font-semibold leading-tight">{title}</h1>}
          <p className="text-sm text-zinc-500">{fmt(t.share.madeWith, { brand: BRAND_NAME })}</p>
          <ShareActions id={id} signedIn={!!user} />
        </section>
      </div>
    </main>
  );
}
