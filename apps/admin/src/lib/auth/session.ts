import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import {
  backendBaseUrl,
  FOOLIOO_SESSION_COOKIE,
  isFounderEmail,
} from "@/lib/auth/founders";

type SessionTokenPayload = {
  userId?: string;
  email?: string;
  displayName?: string;
  exp?: number;
};

export type AdminAuthContext = {
  accessToken: string;
  userId: string;
  email: string | null;
  displayName: string | null;
  cryptographicallyVerified: boolean;
  source: "foolioo_cookie" | "supabase";
};

export type FounderAccessResult =
  | {
      ok: true;
      email: string;
      displayName: string | null;
      accessToken: string;
      backendVerified: boolean;
    }
  | {
      ok: false;
      reason: "unauthenticated" | "unauthorized";
      email: string | null;
    };

export const getAdminAuthContext = cache(async (): Promise<AdminAuthContext | null> => {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(FOOLIOO_SESSION_COOKIE)?.value;
    if (sessionToken) {
      const jwtSecret = process.env.JWT_SECRET?.trim();
      let payload: SessionTokenPayload | null = null;
      let cryptographicallyVerified = false;

      if (jwtSecret) {
        try {
          const verified: unknown = jwt.verify(sessionToken, jwtSecret);
          if (typeof verified === "object" && verified !== null) {
            payload = verified as SessionTokenPayload;
            cryptographicallyVerified = true;
          }
        } catch {
          payload = null;
        }
      } else {
        const decoded: unknown = jwt.decode(sessionToken);
        if (typeof decoded === "object" && decoded !== null) {
          payload = decoded as SessionTokenPayload;
        }
      }

      if (payload?.userId && (!payload.exp || payload.exp * 1000 > Date.now())) {
        return {
          accessToken: sessionToken,
          userId: payload.userId,
          email: payload.email ? payload.email.trim().toLowerCase() : null,
          displayName: payload.displayName ?? null,
          cryptographicallyVerified,
          source: "foolioo_cookie",
        };
      }
    }
  } catch {
    // Fall back to Supabase
  }

  if (!isSupabaseServerConfigured()) {
    return null;
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims as Record<string, unknown> | undefined;
    const userId = typeof claims?.sub === "string" ? claims.sub : null;

    if (error || !claims || !userId) return null;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return null;

    const userMetadata =
      typeof claims.user_metadata === "object" &&
      claims.user_metadata !== null &&
      !Array.isArray(claims.user_metadata)
        ? (claims.user_metadata as Record<string, unknown>)
        : {};
    const displayName =
      [userMetadata.full_name, userMetadata.name, userMetadata.display_name].find(
        (value): value is string => typeof value === "string" && value.trim().length > 0,
      ) ?? null;

    const claimEmail = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null;

    return {
      accessToken,
      userId,
      email: claimEmail,
      displayName,
      cryptographicallyVerified: true,
      source: "supabase",
    };
  } catch {
    return null;
  }
});

type AuthMeResponse = {
  ok?: boolean;
  email?: string;
  user?: {
    email?: string | null;
    displayName?: string | null;
  };
};

export const verifyFounderSession = cache(async (): Promise<FounderAccessResult> => {
  const auth = await getAdminAuthContext();
  if (!auth) {
    return { ok: false, reason: "unauthenticated", email: null };
  }

  const baseUrl = backendBaseUrl();
  if (baseUrl) {
    try {
      const response = await fetch(`${baseUrl}/api/auth/me`, {
        method: "GET",
        headers: { Authorization: `Bearer ${auth.accessToken}` },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });

      if (response.status === 401 || response.status === 403) {
        return { ok: false, reason: "unauthenticated", email: null };
      }

      if (response.ok) {
        const data = (await response.json().catch(() => null)) as AuthMeResponse | null;
        const email = (data?.user?.email ?? data?.email ?? auth.email ?? "").trim().toLowerCase();
        if (!email) {
          return { ok: false, reason: "unauthenticated", email: null };
        }
        if (!isFounderEmail(email)) {
          return { ok: false, reason: "unauthorized", email };
        }
        return {
          ok: true,
          email,
          displayName: data?.user?.displayName ?? auth.displayName ?? null,
          accessToken: auth.accessToken,
          backendVerified: true,
        };
      }
    } catch {
      // Backend unreachable or timed out: fall back to cryptographically verified session
      // so founders can still open /health diagnostics during backend outages.
    }
  }

  if (auth.cryptographicallyVerified && auth.email) {
    if (!isFounderEmail(auth.email)) {
      return { ok: false, reason: "unauthorized", email: auth.email };
    }
    return {
      ok: true,
      email: auth.email,
      displayName: auth.displayName,
      accessToken: auth.accessToken,
      backendVerified: false,
    };
  }

  return { ok: false, reason: "unauthenticated", email: null };
});
