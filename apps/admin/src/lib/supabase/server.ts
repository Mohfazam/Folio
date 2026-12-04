import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function getServerSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  return { url, key };
}

export function isSupabaseServerConfigured(): boolean {
  const { url, key } = getServerSupabaseConfig();
  return Boolean(url && key);
}

export async function createClient() {
  const { url, key } = getServerSupabaseConfig();

  if (!url || !key) {
    throw new Error("Supabase auth environment variables are not configured.");
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Ignored when called from a Server Component.
        }
      },
    },
  });
}
