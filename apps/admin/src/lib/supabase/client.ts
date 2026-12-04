import { createBrowserClient } from "@supabase/ssr";

export type PublicSupabaseConfig = {
  url?: string;
  key?: string;
};

export function resolveBrowserSupabaseConfig(override?: PublicSupabaseConfig) {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || override?.url?.trim() || "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    override?.key?.trim() ||
    "";

  return { url, key };
}

export function isSupabaseBrowserConfigured(override?: PublicSupabaseConfig): boolean {
  const { url, key } = resolveBrowserSupabaseConfig(override);
  return Boolean(url && key);
}

export function createClient(override?: PublicSupabaseConfig) {
  const { url, key } = resolveBrowserSupabaseConfig(override);

  if (!url || !key) {
    throw new Error(
      "Supabase URL or publishable key is missing. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env and restart the dev server.",
    );
  }

  return createBrowserClient(url, key);
}
