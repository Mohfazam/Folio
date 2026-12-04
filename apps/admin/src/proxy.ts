import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { FOOLIOO_SESSION_COOKIE, isFounderEmail } from "@/lib/auth/founders";

function decodeFooliooSession(
  token: string | undefined,
): { valid: boolean; email: string | null } {
  if (!token) return { valid: false, email: null };
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return { valid: false, email: null };
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="));
    const payload = JSON.parse(json) as { userId?: string; email?: string; exp?: number };
    if (!payload?.userId) return { valid: false, email: null };
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return { valid: false, email: null };
    }
    return {
      valid: true,
      email: typeof payload.email === "string" ? payload.email.trim().toLowerCase() : null,
    };
  } catch {
    return { valid: false, email: null };
  }
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  let supabaseEmail: string | null = null;
  let supabaseAuthenticated = false;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && supabaseKey) {
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response = NextResponse.next({ request });
            response.cookies.set(name, value, options);
          });
        },
      },
    });

    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims as Record<string, unknown> | undefined;
    if (!error && typeof claims?.sub === "string") {
      supabaseAuthenticated = true;
      supabaseEmail =
        typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null;
    }
  }

  const cookieSession = decodeFooliooSession(
    request.cookies.get(FOOLIOO_SESSION_COOKIE)?.value,
  );
  const authenticated = cookieSession.valid || supabaseAuthenticated;
  const resolvedEmail = cookieSession.email ?? supabaseEmail;
  const pathname = request.nextUrl.pathname;

  if (pathname === "/" || pathname.startsWith("/health")) {
    if (!authenticated) {
      const signInUrl = new URL("/sign-in", request.url);
      if (pathname !== "/") {
        signInUrl.searchParams.set("redirect", pathname);
      }
      return NextResponse.redirect(signInUrl);
    }

    if (resolvedEmail && !isFounderEmail(resolvedEmail)) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }

  if (pathname === "/sign-in" && authenticated && resolvedEmail && isFounderEmail(resolvedEmail)) {
    const rawRedirect = request.nextUrl.searchParams.get("redirect")?.trim() ?? "";
    const safeRedirect =
      rawRedirect.startsWith("/") &&
      !rawRedirect.startsWith("//") &&
      !rawRedirect.startsWith("/\\")
        ? rawRedirect
        : "/";
    return NextResponse.redirect(new URL(safeRedirect, request.url));
  }

  return response;
}

export const config = {
  matcher: ["/", "/health/:path*", "/sign-in", "/unauthorized", "/auth/callback"],
};
