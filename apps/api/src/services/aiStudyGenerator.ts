import type { StudyGenerationResult } from "@study/shared";
import { config } from "../config.js";
import { aiGenerationSchema } from "../validators/ai.js";

const systemPrompt =
  "You create study content from user-provided source material. Use only the source material. Do not invent facts. Return valid JSON only, with no markdown or extra explanation.";

function buildUserPrompt(rawText: string) {
  return `Source content:\n\"\"\"\n${rawText}\n\"\"\"\n\nCreate JSON with this schema:\n{\n  "title": "short title",\n  "summary": "3-5 sentence short summary",\n  "key_points": [{ "id": "kp1", "text": "main idea", "importance": 1 }],\n  "mcq": [{ "id": "q1", "question": "question", "options": ["A", "B", "C", "D"], "correct": 0, "explanation": "why correct", "related_kp": "kp1", "difficulty": "medium" }],\n  "flashcards": [{ "id": "f1", "front": "front", "back": "back", "related_kp": "kp1" }]\n}\n\nRequirements: 6-10 key_points, 8 MCQs, 8 flashcards. If content is too short, create at least 3 key_points, 4 flashcards, 4 MCQs. MCQs must test understanding, not just recall. Each MCQ has exactly 4 options. correct is 0-3. related_kp must match a key_points id. difficulty is easy, medium, or hard. Return JSON only.`;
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
      return this.validate(await callOpenAI(rawText));
    }
    if (config.aiProvider === "claude" || config.aiProvider === "anthropic") {
      return this.validate(await callClaude(rawText));
    }
    return this.validate(mockGeneration(rawText));
  }

  private static validate(value: unknown): StudyGenerationResult {
    return aiGenerationSchema.parse(value);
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
      max_tokens: 4000,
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
