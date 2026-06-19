import "dotenv/config";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const requiredEnv = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
const missingEnv = requiredEnv.filter((key) => !process.env[key]);

if (missingEnv.length > 0) {
  console.error(`Missing required env vars: ${missingEnv.join(", ")}`);
  process.exit(1);
}

const apiUrl = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
const userId = process.env.DEV_USER_ID ?? "00000000-0000-0000-0000-000000000001";
const scriptDir = dirname(fileURLToPath(import.meta.url));
const apiDir = resolve(scriptDir, "..");
const samplePath = resolveSamplePath(process.argv[2] ?? "samples/short-study-sample.txt");
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

const rawText = await runStep("read sample", () => readFile(samplePath, "utf8"));
const created = await runStep("create content", () => apiRequest("/content", {
  method: "POST",
  body: JSON.stringify({ raw_text: rawText })
}));

const contentId = created.content_item_id;
assert(contentId, "POST /content did not return content_item_id");

const content = await runStep("verify content_items", () => selectSingle("content_items", "id,status,title,word_count", { id: contentId, user_id: userId }));
assert(content.status === "ready", `Expected content status ready, received ${content.status}`);

const keyPoints = await runStep("verify key_points", () => selectMany("key_points", "id,text,importance", { content_item_id: contentId }));
const flashcards = await runStep("verify flashcards", () => selectMany("flashcards", "id,related_kp_id,front,back", { content_item_id: contentId }));
const quizQuestions = await runStep("verify quiz_questions", () => selectMany("quiz_questions", "id,related_kp_id,correct_index", { content_item_id: contentId }));

assert(keyPoints.length >= 3, "Expected at least 3 key points");
assert(flashcards.length >= 4, "Expected at least 4 flashcards");
assert(quizQuestions.length >= 4, "Expected at least 4 quiz questions");

for (const question of quizQuestions.slice(0, 3)) {
  await runStep("submit attempts", () => apiRequest("/attempts", {
    method: "POST",
    body: JSON.stringify({
      content_item_id: contentId,
      quiz_question_id: question.id,
      related_kp_id: question.related_kp_id,
      answer_index: question.correct_index,
      time_spent_seconds: 8
    })
  }));
}

const result = await runStep("get result", () => apiRequest(`/content/${contentId}/result`));
assert(typeof result.accuracy === "number", "Result did not include accuracy");
assert(result.total_questions >= 4, "Result total_questions is too low");

await runStep("create review schedule", () => apiRequest("/review/schedule", {
  method: "POST",
  body: JSON.stringify({
    content_item_id: contentId,
    accuracy: 40
  })
}));

const review = await runStep("verify review_schedule", () => selectSingle("review_schedule", "id,next_review_at,content_item_id", {
  content_item_id: contentId,
  user_id: userId
}));
assert(review.content_item_id === contentId, "Review schedule content id mismatch");

const { error: dueUpdateError } = await runStep("force review due", () => supabase
  .from("review_schedule")
  .update({ next_review_at: new Date(Date.now() - 60_000).toISOString() })
  .eq("id", review.id));
if (dueUpdateError) {
  throw new Error(`Supabase review_schedule due update failed: ${dueUpdateError.message}`);
}

const due = await runStep("get due reviews", () => apiRequest("/review/due"));
assert(Array.isArray(due.items), "GET /review/due did not return items array");
assert(due.items.some((item) => item.content_item_id === contentId || item.content_items?.id === contentId), "Due reviews did not include scheduled content");

console.log(JSON.stringify({
  ok: true,
  api_url: apiUrl,
  content_id: contentId,
  content_status: content.status,
  key_points: keyPoints.length,
  flashcards: flashcards.length,
  quiz_questions: quizQuestions.length,
  accuracy: result.accuracy,
  due_reviews: due.items.length
}, null, 2));

async function apiRequest(path, init = {}) {
  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-user-id": userId,
        ...init.headers
      }
    });
  } catch (error) {
    throw new Error(`API request failed. Is the backend running at ${apiUrl}? ${error.message}`);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(`API ${path} failed with ${response.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function selectSingle(table, columns, filters) {
  let query = supabase.from(table).select(columns);
  for (const [key, value] of Object.entries(filters)) {
    query = query.eq(key, value);
  }
  const { data, error } = await query.single();
  if (error) throw new Error(`Supabase ${table} select failed: ${error.message}`);
  return data;
}

async function selectMany(table, columns, filters) {
  let query = supabase.from(table).select(columns);
  for (const [key, value] of Object.entries(filters)) {
    query = query.eq(key, value);
  }
  const { data, error } = await query;
  if (error) throw new Error(`Supabase ${table} select failed: ${error.message}`);
  return data ?? [];
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function runStep(name, fn) {
  try {
    console.log(`STEP ${name}`);
    return await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`E2E step failed: ${name}. ${message}`);
  }
}

function resolveSamplePath(input) {
  if (input.startsWith("apps/api/")) {
    return resolve(apiDir, input.slice("apps/api/".length));
  }
  return resolve(apiDir, input);
}
