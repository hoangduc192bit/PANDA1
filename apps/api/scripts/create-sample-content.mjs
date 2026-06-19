import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";
const userId = process.env.DEV_USER_ID ?? "00000000-0000-0000-0000-000000000001";
const sampleArg = process.argv[2] ?? "short";

const sampleMap = {
  short: "apps/api/samples/short-study-sample.txt",
  medium: "apps/api/samples/medium-study-sample.txt",
  long: "apps/api/samples/long-study-sample.txt"
};

const samplePath = resolve(sampleMap[sampleArg] ?? sampleArg);
const rawText = await readFile(samplePath, "utf8");

const response = await fetch(`${apiUrl}/content`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-user-id": userId
  },
  body: JSON.stringify({ raw_text: rawText })
});

const data = await response.json().catch(() => null);

if (!response.ok) {
  console.error(`Failed to create content from ${basename(samplePath)}.`);
  console.error(data ?? { status: response.status });
  process.exit(1);
}

console.log(JSON.stringify({
  sample: basename(samplePath),
  api_url: apiUrl,
  user_id: userId,
  ...data
}, null, 2));

