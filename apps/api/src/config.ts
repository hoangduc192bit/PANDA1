import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  aiProvider: (process.env.AI_PROVIDER ?? "mock").toLowerCase(),
  aiProviderApiKey: process.env.AI_PROVIDER_API_KEY ?? "",
  openAiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  claudeModel: process.env.CLAUDE_MODEL ?? "claude-3-5-haiku-latest",
  geminiApiKey: process.env.GEMINI_API_KEY ?? process.env.AI_PROVIDER_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-1.5-flash",
  openRouterApiKey: process.env.OPENROUTER_API_KEY ?? process.env.AI_PROVIDER_API_KEY ?? "",
  openRouterModel: process.env.OPENROUTER_MODEL ?? "openrouter/free",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.1",
  devUserId: process.env.DEV_USER_ID ?? "00000000-0000-0000-0000-000000000001",
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  allowDevUserFallback: process.env.ALLOW_DEV_USER_FALLBACK === "true" || process.env.NODE_ENV !== "production"
};

export function assertRuntimeConfig() {
  const missing = [];
  if (!config.supabaseUrl) missing.push("SUPABASE_URL");
  if (!config.supabaseServiceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if ((config.aiProvider === "openai" || config.aiProvider === "claude" || config.aiProvider === "anthropic") && !config.aiProviderApiKey) {
    missing.push("AI_PROVIDER_API_KEY");
  }
  if (config.aiProvider === "gemini" && !config.geminiApiKey) {
    missing.push("GEMINI_API_KEY");
  }
  if (config.aiProvider === "openrouter" && !config.openRouterApiKey) {
    missing.push("OPENROUTER_API_KEY");
  }
  if (config.aiProvider === "ollama" && !config.ollamaBaseUrl) {
    missing.push("OLLAMA_BASE_URL");
  }
  if (config.aiProvider === "ollama" && !config.ollamaModel) {
    missing.push("OLLAMA_MODEL");
  }
  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(", ")}`);
  }
}
