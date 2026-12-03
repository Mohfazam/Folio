"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  backendBaseUrl,
  FOOLIOO_SESSION_COOKIE,
  isFounderEmail,
} from "@/lib/auth/founders";

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export type SignInFormState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
} | null;

function resolveSafeRedirect(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }
  return trimmed;
}

export async function signInWithEmailAction(
  _prevState: SignInFormState,
  formData: FormData,
): Promise<SignInFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors };
  }

  const baseUrl = backendBaseUrl();
  if (!baseUrl) {
    return { error: "BACKEND_API_URL is not configured on the admin server." };
  }

  let verifiedToken = "";
  let verifiedEmail = parsed.data.email.toLowerCase();

  try {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: verifiedEmail,
        password: parsed.data.password,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      token?: string;
      error?: string;
      user?: { email?: string };
    } | null;

    if (!response.ok || !payload?.ok || !payload.token) {
      return { error: payload?.error || "Invalid email or password." };
    }

    verifiedToken = payload.token;
    verifiedEmail = (payload.user?.email ?? parsed.data.email).trim().toLowerCase();
  } catch {
    return { error: "Could not reach the Folio backend authentication service." };
  }

  const cookieStore = await cookies();
  cookieStore.set({
    name: FOOLIOO_SESSION_COOKIE,
    value: verifiedToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });

  if (!isFounderEmail(verifiedEmail)) {
    redirect("/unauthorized");
  }

  redirect(resolveSafeRedirect(formData.get("redirectTo")));
}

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
