import { NextResponse } from "next/server";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { isFounderEmail } from "@/lib/auth/founders";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const authError = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const requestedNext = searchParams.get("next");

  if (authError || !code || !isSupabaseServerConfigured()) {
    const signInUrl = new URL("/sign-in", origin);
    signInUrl.searchParams.set("error", errorDescription || "Sign-in could not be completed.");
    return NextResponse.redirect(signInUrl);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    const signInUrl = new URL("/sign-in", origin);
    signInUrl.searchParams.set("error", "Authentication could not be completed. Please try again.");
    return NextResponse.redirect(signInUrl);
  }

  const email = data.session.user.email?.trim().toLowerCase() ?? null;
  if (!isFounderEmail(email)) {
    return NextResponse.redirect(new URL("/unauthorized", origin));
  }

  const safeNext =
    requestedNext &&
    requestedNext.trim().startsWith("/") &&
    !requestedNext.trim().startsWith("//") &&
    !requestedNext.trim().startsWith("/\\")
      ? requestedNext.trim()
      : "/";

  return NextResponse.redirect(new URL(safeNext, origin));
}
