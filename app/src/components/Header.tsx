"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import posthog from "posthog-js";
import { authClient } from "@/lib/auth-client";
import { posthogEnabled } from "@/lib/posthog-config";
import { CreditCount } from "./CreditCount";
import { FeedbackButton } from "./FeedbackButton";
import { IdentifyUser } from "./IdentifyUser";
import { LangSwitch, useT } from "./i18n";
import { Logo } from "./ui";

export function Header({ email, children }: { email: string; children?: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const t = useT();
  const nav = [
    { href: "/projects", label: t.common.reels },
    { href: "/pricing", label: t.common.pricing },
  ];
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
        <Logo href="/projects" compact={!!children} />
        {children ? <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div> : (
          <nav aria-label={t.common.mainNav} className="hidden flex-1 items-center gap-1 sm:flex">
            {nav.map((n) => {
              const on = path === n.href || path.startsWith(`${n.href}/`);
              return (
                <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                  className={`relative rounded-md px-3 py-1.5 text-[15px] font-medium transition-colors ${on ? "text-zinc-900" : "text-zinc-600 hover:text-zinc-900"}`}>
                  {n.label}
                  {on && <span aria-hidden className="absolute inset-x-3 -bottom-[11px] h-0.5 rounded-full bg-accent" />}
                </Link>
              );
            })}
          </nav>
        )}
        {!children && <span className="flex-1 sm:hidden" />}
        {posthogEnabled && <IdentifyUser />}
        <CreditCount />
        <span className="hidden md:contents"><LangSwitch /></span>
        <span className="hidden sm:contents"><FeedbackButton /></span>
        <Link href="/settings/account" title={email} aria-label={`${t.common.account} (${email})`}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo text-sm font-semibold uppercase text-white ring-2 ring-white transition hover:ring-accent/40">
          {email.slice(0, 1)}
        </Link>
        <button className="hidden text-sm text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline lg:inline"
          onClick={async () => { await authClient.signOut(); if (posthogEnabled) posthog.reset(); router.push("/login"); router.refresh(); }}>{t.common.signOut}</button>
      </div>
    </header>
  );
}
