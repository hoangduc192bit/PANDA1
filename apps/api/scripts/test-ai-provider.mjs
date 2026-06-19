import "dotenv/config";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AIStudyGenerator } from "../src/services/aiStudyGenerator.ts";

const provider = process.env.AI_PROVIDER ?? "mock";
const scriptDir = dirname(fileURLToPath(import.meta.url));
const apiDir = resolve(scriptDir, "..");
const samplePath = resolveSamplePath(process.argv[2] ?? "samples/short-study-sample.txt");
const rawText = await readFile(samplePath, "utf8");

try {
  const result = await AIStudyGenerator.generate(rawText);
  assertNonEmptyString(result.title, "title");
  assertNonEmptyString(result.summary, "summary");
  assertMinLength(result.key_points, 3, "key_points");
  assertMinLength(result.flashcards, 4, "flashcards");
  assertMinLength(result.mcq, 4, "mcq");

  for (const [index, question] of result.mcq.entries()) {
    assert(Array.isArray(question.options), `mcq[${index}].options must be an array`);
    assert(question.options.length === 4, `mcq[${index}].options must contain exactly 4 options`);
    assert(question.correct >= 0 && question.correct <= 3, `mcq[${index}].correct must be 0..3`);
  }

  console.log(JSON.stringify({
    ok: true,
    provider,
    sample: samplePath,
    title: result.title,
    key_points: result.key_points.length,
    flashcards: result.flashcards.length,
    mcq: result.mcq.length
  }, null, 2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify({
    ok: false,
    provider,
    sample: samplePath,
    error: message
  }, null, 2));
  process.exit(1);
}

function assertNonEmptyString(value, name) {
  assert(typeof value === "string" && value.trim().length > 0, `${name} must be a non-empty string`);
}

function assertMinLength(value, minLength, name) {
  assert(Array.isArray(value), `${name} must be an array`);
  assert(value.length >= minLength, `${name} must contain at least ${minLength} items`);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function resolveSamplePath(input) {
  if (input.startsWith("apps/api/")) {
    return resolve(apiDir, input.slice("apps/api/".length));
  }
  return resolve(apiDir, input);
}
