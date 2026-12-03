import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { FOOLIOO_SESSION_COOKIE } from "@/lib/auth/founders";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(FOOLIOO_SESSION_COOKIE);

  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore Supabase cleanup errors
    }
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
