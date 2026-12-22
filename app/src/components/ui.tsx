"use client";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { BRAND_NAME } from "@/lib/brand";

/** The mark (a reel frame with a play cue) and the serif wordmark. */
export function Logo({ href = "/", compact = false, className = "" }: { href?: string; compact?: boolean; className?: string }) {
  return (
    <Link href={href} aria-label={BRAND_NAME} className={`inline-flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}>
      <span aria-hidden className="grid h-7 w-7 place-items-center rounded-[7px] bg-accent text-white shadow-[0_2px_6px_-2px_rgba(201,58,27,0.6)]">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z" /></svg>
      </span>
      <span className={`${compact ? "hidden lg:inline" : ""} whitespace-nowrap font-head text-[19px] font-semibold tracking-tight text-zinc-900`}>{BRAND_NAME}</span>
    </Link>
  );
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[10px] border border-zinc-200 bg-white shadow-paper ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/70 px-4 py-3">
          <h2 className="text-[17px] font-semibold text-zinc-900">{title}</h2>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" };
export function Button({ variant = "secondary", size = "md", className = "", ...p }: BtnProps) {
  const v = {
    primary: "bg-accent text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_4px_12px_-6px_rgba(201,58,27,0.7)] hover:bg-accent-dark disabled:bg-zinc-300 disabled:shadow-none",
    secondary: "border border-zinc-300 bg-white hover:border-zinc-400 hover:bg-zinc-50 text-zinc-800 disabled:text-zinc-400",
    ghost: "text-zinc-600 hover:bg-zinc-100 disabled:text-zinc-300",
    danger: "text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent",
  }[variant];
  const s = size === "sm" ? "min-h-8 px-2.5 text-xs" : "min-h-10 px-3.5 text-sm";
  return <button type="button" className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0 ${v} ${s} ${className}`} {...p} />;
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-zinc-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-[15px] outline-none transition placeholder:text-zinc-400 hover:border-zinc-400 focus:border-accent focus:ring-3 focus:ring-accent/15";

export function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />;
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) }, body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${r.status})`);
  return data as T;
}
