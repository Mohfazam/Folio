export const FOOLIOO_SESSION_COOKIE = "foolioo_session";

export function backendBaseUrl(): string {
  const raw =
    process.env.BACKEND_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    "";
  if (!raw) return "";
  return raw
    .replace(/^http:\/\/localhost(?=[:/]|$)/i, "http://127.0.0.1")
    .replace(/\/+$/, "");
}

export function mainAppBaseUrl(): string {
  const raw =
    process.env.FOOLIOO_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_FOOLIOO_APP_URL?.trim() ||
    "https://foolioo.app";
  return raw.replace(/\/+$/, "");
}

export function getAllowedFounderEmails(): string[] {
  const rawLists = [
    process.env.FOUNDER_ADMIN_EMAILS,
    process.env.CO_FOUNDER_ADMIN_EMAILS,
    process.env.FOUNDER_EMAILS,
    process.env.NEXT_PUBLIC_FOUNDER_EMAILS,
    process.env.FOUNDER_EMAIL,
    process.env.COFOUNDER_EMAIL,
  ];

  const unique = new Set<string>();
  for (const raw of rawLists) {
    if (!raw) continue;
    for (const item of raw.split(",")) {
      const normalized = item.trim().toLowerCase();
      if (normalized) unique.add(normalized);
    }
  }
  return Array.from(unique);
}

export function isFounderEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = getAllowedFounderEmails();
  if (allowed.length === 0) return false;
  return allowed.includes(email.trim().toLowerCase());
}
