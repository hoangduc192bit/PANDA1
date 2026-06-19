import type { StudyGenerationResult } from "@study/shared";
import { config } from "../config.js";
import { aiGenerationSchema } from "../validators/ai.js";

const systemPrompt =
  "You create high-quality study content from user-provided source material. Use only the source material. Do not invent facts, examples, statistics, names, or claims outside the source. Return valid JSON only, with no markdown or extra explanation.";

function buildUserPrompt(rawText: string) {
  return `Source content:\n\"\"\"\n${rawText}\n\"\"\"\n\nCreate JSON with this schema:\n{\n  "title": "short title",\n  "summary": "3-5 concise sentences, no filler",\n  "key_points": [{ "id": "kp1", "text": "distinct main idea", "importance": 1 }],\n  "mcq": [{ "id": "q1", "question": "conceptual question", "options": ["A", "B", "C", "D"], "correct": 0, "explanation": "why the correct option follows from the source", "related_kp": "kp1", "difficulty": "medium" }],\n  "flashcards": [{ "id": "f1", "front": "specific recall prompt", "back": "short checkable answer", "related_kp": "kp1" }]\n}\n\nQuality requirements:\n- Return JSON only.\n- Use only the source content. Do not add outside facts.\n- For long content, prioritize the most important ideas across the whole source, not just the first section.\n- Summary must be short, clear, and no more than 5 sentences.\n- Create 6-10 distinct key_points with no duplicates. Prefer definitions, mechanisms, tradeoffs, procedures, and common misconceptions.\n- Create 8 flashcards. Each front should test one idea. Each back should be concise and easy to check.\n- Create 8 MCQs. Each question must test understanding, application, comparison, or cause-and-effect, not simple phrase recall.\n- Each MCQ must have exactly 4 plausible options. Distractors should reflect likely misunderstandings.\n- correct must be an index from 0 to 3.\n- explanation must explain why the correct option is correct using the source.\n- related_kp must exactly match an id in key_points.\n- difficulty must be easy, medium, or hard.\n- If the source is too short, still create at least 3 key_points, 4 flashcards, and 4 MCQs based only on available information.`;
}

export class AIStudyGenerator {
  static async generate(rawText: string): Promise<StudyGenerationResult> {
    const provider = () => this.generateOnce(rawText);
    try {
      return await provider();
    } catch (firstError) {
      if (config.aiProvider === "mock") {
        throw firstError;
      }
      try {
        return await provider();
      } catch (secondError) {
        throw secondError instanceof Error ? secondError : firstError;
      }
    }
  }

  private static async generateOnce(rawText: string): Promise<StudyGenerationResult> {
    if (config.aiProvider === "openai") {
      return this.validate(await callOpenAI(rawText), rawText);
    }
    if (config.aiProvider === "claude" || config.aiProvider === "anthropic") {
      return this.validate(await callClaude(rawText), rawText);
    }
    if (config.aiProvider === "gemini") {
      return this.validate(await callGemini(rawText), rawText);
    }
    if (config.aiProvider === "openrouter") {
      return this.validate(await callOpenRouter(rawText), rawText);
    }
    if (config.aiProvider === "ollama") {
      return this.validate(await callOllama(rawText), rawText);
    }
    return this.validate(mockGeneration(rawText), rawText);
  }

  private static validate(value: unknown, rawText: string): StudyGenerationResult {
    return aiGenerationSchema.parse(normalizeStudyGeneration(value, rawText));
  }
}

async function callOpenAI(rawText: string): Promise<unknown> {
  if (!config.aiProviderApiKey) {
    throw new Error("AI_PROVIDER_API_KEY is required for OpenAI provider");
  }
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.aiProviderApiKey}`
    },
    body: JSON.stringify({
      model: config.openAiModel,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildUserPrompt(rawText) }
      ],
      temperature: 0.2
    })
  });
  if (!response.ok) {
    throw new Error(`OpenAI request failed: ${response.status}`);
  }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return parseJsonWithRepair(data.choices?.[0]?.message?.content ?? "");
}

async function callClaude(rawText: string): Promise<unknown> {
  if (!config.aiProviderApiKey) {
    throw new Error("AI_PROVIDER_API_KEY is required for Claude provider");
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.aiProviderApiKey,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: config.claudeModel,
      max_tokens: 5000,
      system: systemPrompt,
      messages: [{ role: "user", content: buildUserPrompt(rawText) }],
      temperature: 0.2
    })
  });
  if (!response.ok) {
    throw new Error(`Claude request failed: ${response.status}`);
  }
  const data = await response.json() as { content?: Array<{ type: string; text?: string }> };
  return parseJsonWithRepair(data.content?.find((part) => part.type === "text")?.text ?? "");
}

async function callGemini(rawText: string): Promise<unknown> {
  if (!config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY or AI_PROVIDER_API_KEY is required for Gemini provider");
  }
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": config.geminiApiKey
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: buildUserPrompt(rawText) }]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json"
      }
    })
  });
  if (!response.ok) {
    throw new Error(`Gemini request failed: ${response.status} ${await response.text().catch(() => "")}`.trim());
  }
  const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  return parseJsonWithRepair(text);
}

async function callOpenRouter(rawText: string): Promise<unknown> {
  if (!config.openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY or AI_PROVIDER_API_KEY is required for OpenRouter provider");
  }
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.openRouterApiKey}`,
      "HTTP-Referer": "http://localhost",
      "X-Title": "30-Minute Study App"
    },
    body: JSON.stringify({
      model: config.openRouterModel,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildUserPrompt(rawText) }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2
    })
  });
  if (!response.ok) {
    throw new Error(`OpenRouter request failed: ${response.status} ${await response.text().catch(() => "")}`.trim());
  }
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return parseJsonWithRepair(data.choices?.[0]?.message?.content ?? "");
}

async function callOllama(rawText: string): Promise<unknown> {
  const baseUrl = config.ollamaBaseUrl.replace(/\/+$/, "");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: config.ollamaModel,
        system: systemPrompt,
        prompt: buildUserPrompt(rawText),
        format: "json",
        stream: false,
        options: {
          temperature: 0.2
        }
      })
    });
  } catch {
    throw new Error(`Ollama is not reachable at ${baseUrl}. Start Ollama and pull model "${config.ollamaModel}".`);
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama request failed: ${response.status}. Make sure Ollama is running and model "${config.ollamaModel}" is pulled. ${body}`.trim());
  }
  const data = await response.json() as { response?: string; error?: string };
  if (data.error) {
    throw new Error(`Ollama error: ${data.error}`);
  }
  return parseJsonWithRepair(data.response ?? "");
}

function parseJsonWithRepair(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error("AI returned invalid JSON");
  }
}

function normalizeStudyGeneration(value: unknown, rawText: string): StudyGenerationResult {
  const source = isRecord(value) ? value : {};
  const sourceSentences = splitSentences(rawText);
  const rawKeyPoints = Array.isArray(source.key_points) ? source.key_points : [];
  const keyPointIdMap = new Map<string, string>();

  const keyPoints = uniqueByText(rawKeyPoints.map((item, index) => {
    if (!isRecord(item)) return null;
    const text = cleanString(item.text);
    if (!text) return null;
    const id = `kp${index + 1}`;
    const oldId = cleanString(item.id);
    if (oldId) keyPointIdMap.set(oldId, id);
    return {
      id,
      text: truncate(text, 220),
      importance: clampInt(Number(item.importance ?? 3), 1, 5)
    };
  }).filter(isPresent)).slice(0, 10);

  for (const sentence of sourceSentences) {
    if (keyPoints.length >= 3) break;
    const text = truncate(sentence, 220);
    if (text && !keyPoints.some((kp) => normalizeText(kp.text) === normalizeText(text))) {
      keyPoints.push({ id: `kp${keyPoints.length + 1}`, text, importance: 3 });
    }
  }

  if (keyPoints.length === 0) {
    throw new Error("AI output has no usable key points");
  }

  keyPoints.forEach((kp, index) => {
    kp.id = `kp${index + 1}`;
  });

  const firstKeyPoint = keyPoints[0];
  if (!firstKeyPoint) {
    throw new Error("AI output has no usable key points");
  }

  const title = truncate(cleanString(source.title) || firstSentence(rawText) || "Study session", 120);
  const summary = truncate(cleanString(source.summary) || sourceSentences.slice(0, 3).join(" "), 700);
  if (!summary) {
    throw new Error("AI output has no usable summary");
  }

  const resolveRelated = (related: unknown, fallbackIndex: number) => {
    const rawRelated = cleanString(related);
    const mapped = rawRelated ? keyPointIdMap.get(rawRelated) : null;
    if (mapped && keyPoints.some((kp) => kp.id === mapped)) return mapped;
    return keyPoints[fallbackIndex % keyPoints.length]?.id ?? firstKeyPoint.id;
  };

  const rawMcq = Array.isArray(source.mcq) ? source.mcq : [];
  const mcq = uniqueByQuestion(rawMcq.map((item, index) => {
    if (!isRecord(item)) return null;
    const question = truncate(cleanString(item.question), 240);
    if (!question) return null;
    const options = normalizeOptions(Array.isArray(item.options) ? item.options : [], Number(item.correct ?? 0));
    return {
      id: `q${index + 1}`,
      question,
      options,
      correct: clampInt(Number(item.correct ?? 0), 0, 3),
      explanation: truncate(cleanString(item.explanation) || `The correct answer follows from this key point: ${keyPoints[index % keyPoints.length]?.text ?? firstKeyPoint.text}`, 360),
      related_kp: resolveRelated(item.related_kp, index),
      difficulty: normalizeDifficulty(item.difficulty)
    };
  }).filter(isPresent)).slice(0, 8);

  for (const [index, keyPoint] of keyPoints.entries()) {
    if (mcq.length >= 4) break;
    mcq.push({
      id: `q${mcq.length + 1}`,
      question: `Which statement best matches this key point: ${truncate(keyPoint.text, 120)}?`,
      options: [
        keyPoint.text,
        "A detail that is not supported by the source",
        "A broader claim that the source does not establish",
        "A reversed version of the source idea"
      ],
      correct: 0,
      explanation: `The correct option restates the source-backed key point: ${keyPoint.text}`,
      related_kp: keyPoint.id,
      difficulty: index === 0 ? "easy" : "medium"
    });
  }

  const rawFlashcards = Array.isArray(source.flashcards) ? source.flashcards : [];
  const flashcards = uniqueByQuestion(rawFlashcards.map((item, index) => {
    if (!isRecord(item)) return null;
    const front = truncate(cleanString(item.front), 180);
    const back = truncate(cleanString(item.back), 280);
    if (!front || !back) return null;
    return {
      id: `f${index + 1}`,
      front,
      back,
      related_kp: resolveRelated(item.related_kp, index)
    };
  }).filter(isPresent)).slice(0, 8);

  for (const keyPoint of keyPoints) {
    if (flashcards.length >= 4) break;
    flashcards.push({
      id: `f${flashcards.length + 1}`,
      front: `What is the main idea of this point: ${truncate(keyPoint.text, 90)}?`,
      back: keyPoint.text,
      related_kp: keyPoint.id
    });
  }

  mcq.forEach((item, index) => {
    item.id = `q${index + 1}`;
  });
  flashcards.forEach((item, index) => {
    item.id = `f${index + 1}`;
  });

  return {
    title,
    summary,
    key_points: keyPoints,
    mcq,
    flashcards
  };
}

function normalizeOptions(options: unknown[], correctIndex: number): [string, string, string, string] {
  const cleaned = options.map(cleanString).filter(Boolean);
  const unique = Array.from(new Set(cleaned.map((item) => truncate(item, 180))));
  while (unique.length < 4) {
    const fillers = [
      "A claim not supported by the source",
      "A statement that is too broad for the source",
      "A reversed interpretation of the source",
      "An unrelated detail"
    ];
    unique.push(fillers[unique.length] ?? `Unsupported option ${unique.length + 1}`);
  }
  const result = unique.slice(0, 4) as [string, string, string, string];
  const safeCorrect = clampInt(correctIndex, 0, 3);
  if (!result[safeCorrect]) {
    result[0] = result[0] || "The source-backed answer";
  }
  return result;
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 30)
    .slice(0, 10);
}

function firstSentence(text: string): string {
  return splitSentences(text)[0] ?? text.replace(/\s+/g, " ").trim().slice(0, 80);
}

function cleanString(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function truncate(value: string, maxLength: number): string {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 3).trim()}...`;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeDifficulty(value: unknown): "easy" | "medium" | "hard" {
  return value === "easy" || value === "medium" || value === "hard" ? value : "medium";
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function uniqueByText<T extends { text: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeText(item.text);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function uniqueByQuestion<T extends { question?: string; front?: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = normalizeText(item.question ?? item.front ?? "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPresent<T>(value: T | null): value is T {
  return value !== null;
}

function mockGeneration(rawText: string): StudyGenerationResult {
  const clean = rawText.replace(/\s+/g, " ").trim();
  const seed = clean.slice(0, 90) || "Noi dung hoc tap";
  const keyPoints = Array.from({ length: 6 }, (_, index) => ({
    id: `kp${index + 1}`,
    text: `Y chinh ${index + 1}: ${seed}${index === 0 ? "" : ` (${index + 1})`}`,
    importance: index < 2 ? 5 : 3
  }));
  const fallbackPoint = keyPoints[0];
  if (!fallbackPoint) {
    throw new Error("Mock generation failed to create key points");
  }
  const pointAt = (index: number) => keyPoints[index % keyPoints.length] ?? fallbackPoint;
  return {
    title: clean.slice(0, 56) || "Bai hoc moi",
    summary: `Ban tom tat mock duoc tao tu noi dung nguoi dung cung cap. No giup kiem thu luong tao bai hoc khi chua cau hinh AI key.`,
    key_points: keyPoints,
    mcq: Array.from({ length: 8 }, (_, index) => {
      const point = pointAt(index);
      return {
        id: `q${index + 1}`,
        question: `Cau ${index + 1}: Y nao phu hop nhat voi noi dung da hoc?`,
        options: [
          point.text,
          "Mot lua chon khong lien quan",
          "Mot ket luan khong co trong noi dung",
          "Mot chi tiet bi dien giai sai"
        ],
        correct: 0,
        explanation: "Dap an dung vi bam sat y chinh duoc rut ra tu noi dung nguon.",
        related_kp: point.id,
        difficulty: index < 2 ? "easy" : index > 5 ? "hard" : "medium"
      };
    }),
    flashcards: Array.from({ length: 8 }, (_, index) => {
      const point = pointAt(index);
      return {
        id: `f${index + 1}`,
        front: `The ${index + 1}: Nho y chinh nao?`,
        back: point.text,
        related_kp: point.id
      };
    })
  };
}
