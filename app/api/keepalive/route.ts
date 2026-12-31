import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Daily Vercel Cron ping (vercel.json) so the free-plan Supabase project isn't paused for inactivity. */
export async function GET() {
  const supabase = await createClient();
  // One tiny real query: only database activity counts, not just reaching the API
  const { error } = await supabase.from("courses").select("id", { head: true, count: "exact" }).limit(1);
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  return NextResponse.json({ ok: true });
}
