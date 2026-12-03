"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { FOOLIOO_SESSION_COOKIE } from "@/lib/auth/founders";

export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(FOOLIOO_SESSION_COOKIE);

  if (isSupabaseServerConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore Supabase sign-out errors during cleanup
    }
  }

  redirect("/sign-in");
}
