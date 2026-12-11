import "dotenv/config";
import dotenv from "dotenv";
dotenv.config();
dotenv.config({ path: "apps/calling/.env" });
dotenv.config({ path: "apps/messenger/.env" });

function required(key: string, fallback?: string): string {
  const value = process.env[key] || fallback;
  if (!value) {
    throw new Error(`[messenger/config] Missing required env var: ${key}`);
  }
  return value.trim();
}

function optional(key: string, fallback: string): string {
  const value = process.env[key];
  return value && value.trim().length > 0 ? value.trim() : fallback;
}

export const env = {
  port: parseInt(optional("PORT", optional("MESSENGER_PORT", "3002")), 10),
  publicUrl: optional("PUBLIC_URL", ""),
  internalSecret: optional("MESSENGER_INTERNAL_SECRET", optional("BACKEND_WORKER_SECRET", "folio-messenger-internal-secret")),
  backendWorkerSecret: optional("BACKEND_WORKER_SECRET", "folio-worker-secret-internal-access-token"),
  plivoAuthId: required("PLIVO_AUTH_ID"),
  plivoAuthToken: required("PLIVO_AUTH_TOKEN"),
  plivoPhoneNumber: required("PLIVO_PHONE_NUMBER"),
  geminiApiKey: required("GEMINI_API_KEY"),
  geminiPrimaryModel: optional("GEMINI_PRIMARY_MODEL", "gemini-3.8-flash"),
  geminiFallbackModel: optional("GEMINI_FALLBACK_MODEL", "gemini-3.8-flash"),
  dltEntityId: optional("PLIVO_DLT_ENTITY_ID", ""),
  dltTemplateId: optional("PLIVO_DLT_TEMPLATE_ID", ""),
  dltTemplateCategory: optional("PLIVO_DLT_TEMPLATE_CATEGORY", ""),
  smsEnabled: optional("SMS_ENABLED", "false").toLowerCase() === "true",
  whatsappEnabled: optional("WHATSAPP_ENABLED", "true").toLowerCase() === "true",
  whatsappPhoneNumberId: optional("WHATSAPP_PHONE_NUMBER_ID", ""),
  whatsappAccessToken: optional("WHATSAPP_ACCESS_TOKEN", ""),
  whatsappApiVersion: optional("WHATSAPP_API_VERSION", "v21.0"),
  whatsappVerifyToken: optional("WHATSAPP_VERIFY_TOKEN", "folio-whatsapp-verify-token"),
  whatsappAppSecret: optional("WHATSAPP_APP_SECRET", ""),
  backendUrl: optional("BACKEND_URL", "http://localhost:3001"),
};
