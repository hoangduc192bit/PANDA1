import { createRequire } from "module";
import { config } from "../config.js";

// Use CJS require to avoid ESM/CJS interop issues with pdf-parse
const require = createRequire(import.meta.url);
type PdfParseFn = (dataBuffer: Buffer) => Promise<{ text: string; numpages: number; info: unknown }>;
const pdfParse: PdfParseFn = require("pdf-parse");

/**
 * Extract raw text from a PDF buffer using pdf-parse.
 */
export async function extractFromPdf(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer);
  const text = data.text?.replace(/\s+/g, " ").trim() ?? "";
  if (!text || text.length < 20) {
    throw new Error("Không đọc được nội dung từ PDF. Hãy thử file PDF chứa text (không phải ảnh scan).");
  }
  return text;
}

/**
 * Extract text from an image buffer by calling the configured AI Vision API.
 * Falls back to a helpful error if the provider doesn't support vision.
 */
export async function extractFromImage(buffer: Buffer, mimeType: string): Promise<string> {
  const base64 = buffer.toString("base64");

  if (config.aiProvider === "gemini") {
    return extractImageWithGemini(base64, mimeType);
  }
  if (config.aiProvider === "openai") {
    return extractImageWithOpenAI(base64, mimeType);
  }
  if (config.aiProvider === "mock") {
    // Mock: return a canned text so end-to-end tests still work without a real API key.
    return "Đây là nội dung mẫu được giả lập từ hình ảnh bằng mock provider. Nội dung thật sẽ được đọc bằng AI Vision khi cấu hình provider thật (gemini hoặc openai).";
  }
  throw new Error(`AI provider "${config.aiProvider}" không hỗ trợ đọc hình ảnh. Hãy đổi sang gemini hoặc openai.`);
}

async function extractImageWithGemini(base64: string, mimeType: string): Promise<string> {
  if (!config.geminiApiKey) {
    throw new Error("GEMINI_API_KEY bị thiếu. Thêm vào .env để dùng tính năng đọc ảnh.");
  }
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64
                }
              },
              {
                text: "Extract ALL text from this image accurately and completely. Return only the extracted text, preserving the original structure. Do not add any commentary."
              }
            ]
          }
        ],
        generationConfig: { temperature: 0.1 }
      })
    }
  );

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(`Gemini Vision thất bại: ${response.status} ${errorBody}`.trim());
  }

  const data = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text || text.length < 10) {
    throw new Error("Không đọc được text trong ảnh. Hãy chụp rõ hơn và thử lại.");
  }
  return text;
}

async function extractImageWithOpenAI(base64: string, mimeType: string): Promise<string> {
  if (!config.aiProviderApiKey) {
    throw new Error("AI_PROVIDER_API_KEY bị thiếu. Thêm vào .env để dùng tính năng đọc ảnh.");
  }
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.aiProviderApiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64}` }
            },
            {
              type: "text",
              text: "Extract ALL text from this image accurately and completely. Return only the extracted text, preserving the original structure. Do not add any commentary."
            }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 4000
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI Vision thất bại: ${response.status}`);
  }

  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text || text.length < 10) {
    throw new Error("Không đọc được text trong ảnh. Hãy chụp rõ hơn và thử lại.");
  }
  return text;
}
