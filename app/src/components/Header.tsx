"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import posthog from "posthog-js";
import { authClient } from "@/lib/auth-client";
import { posthogEnabled } from "@/lib/posthog-config";
import { CreditCount } from "./CreditCount";
import { FeedbackButton } from "./FeedbackButton";
import { IdentifyUser } from "./IdentifyUser";

export function Header({ email, children }: { email: string; children?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-[#f6f5f0]/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-3">
        <Link href="/projects" className="font-mono text-xs font-medium tracking-widest text-accent">REELS STUDIO</Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
        {posthogEnabled && <IdentifyUser />}
        <FeedbackButton />
        <CreditCount />
        <Link href="/settings/account" className="hidden text-xs text-zinc-500 hover:underline sm:inline" title="खाता / Account">{email}</Link>
        <Link href="/settings/account" className="text-xs text-zinc-600 underline sm:hidden">खाता / Account</Link>
        <button className="text-xs text-zinc-600 underline" onClick={async () => { await authClient.signOut(); if (posthogEnabled) posthog.reset(); router.push("/login"); router.refresh(); }}>Sign out</button>
      </div>
    </header>
  );
}
