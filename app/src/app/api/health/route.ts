import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    await pool.query("select 1");
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[health] database check failed", e);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
