import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/http";

export default async function Home() {
  if (await currentUser()) redirect("/projects");
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 p-8">
      <p className="font-mono text-xs tracking-widest text-accent">REELS STUDIO</p>
      <h1 className="text-5xl font-semibold leading-tight">Write it, voice it, render it.<br /><span className="text-accent">One reel at a time.</span></h1>
      <p className="max-w-xl text-lg text-zinc-600">Type a script or let Claude, GPT, Gemini or a local model write one. Edit every scene, pick a voice in Nepali, Hindi or English, choose a style, and get a captioned vertical video.</p>
      <div className="flex gap-3">
        <Link href="/signup" className="rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-accent-dark">Create an account</Link>
        <Link href="/login" className="rounded-lg border border-zinc-300 bg-white px-5 py-3 font-medium hover:bg-zinc-50">Sign in</Link>
        <Link href="/pricing" className="px-2 py-3 font-medium text-zinc-700 underline">Pricing</Link>
      </div>
    </main>
  );
}
