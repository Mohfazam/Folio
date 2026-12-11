import dotenv from "dotenv";
dotenv.config();
dotenv.config({ path: "apps/calling/.env" });

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value.trim();
}

function optional(key: string): string | undefined {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
}

const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.RAILWAY_ENVIRONMENT);

export const env = {
  plivoAuthId: required("PLIVO_AUTH_ID"),
  plivoAuthToken: required("PLIVO_AUTH_TOKEN"),
  plivoPhoneNumber: required("PLIVO_PHONE_NUMBER"),
  myTestPhoneNumber: optional("MY_TEST_PHONE_NUMBER"),
  callingServiceSecret: isProduction ? required("CALLING_SERVICE_SECRET") : optional("CALLING_SERVICE_SECRET"),
  sarvamApiKey: required("SARVAM_API_KEY"),
  geminiApiKey: required("GEMINI_API_KEY"),
  groqApiKey: optional("GROQ_API_KEY") ?? "",
  groqModel: optional("GROQ_MODEL") ?? "llama-3.3-70b-versatile",
  groqFallbackModel: optional("GROQ_FALLBACK_MODEL") ?? "llama-3.1-8b-instant",
  cerebrasApiKey: optional("CEREBRAS_API_KEY") ?? "",
  cerebrasModel: optional("CEREBRAS_MODEL") ?? "llama-3.1-8b",
  llmPrimaryProvider: (optional("LLM_PRIMARY_PROVIDER") ?? "groq") as "groq" | "cerebras" | "gemini",
  llmFirstTokenTimeoutMs: Number(optional("LLM_FIRST_TOKEN_TIMEOUT_MS") ?? "850") || 850,
  llmCooldownMs: Number(optional("LLM_COOLDOWN_MS") ?? "45000") || 45000,
  publicUrl: required("PUBLIC_URL"), // Railway or ngrok URL for Plivo webhooks
};
