import type { StudySession } from "@study/shared";
import { supabase, unwrap } from "../db/supabase.js";
import { HttpError } from "../http/errors.js";
import { assertWordLimit } from "../utils/text.js";
import { AIStudyGenerator } from "./aiStudyGenerator.js";

type KeyPointRow = { id: string; text: string; importance: number };
type FlashcardRow = { id: string; related_kp_id: string | null; front: string; back: string };
type QuizRow = {
  id: string;
  related_kp_id: string | null;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
  difficulty: "easy" | "medium" | "hard";
};

export class ContentService {
  static async list(userId: string) {
    const result = await supabase
      .from("content_items")
      .select("id,title,summary,word_count,status,error_message,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return unwrap(result);
  }

  static async createFromText(userId: string, rawText: string) {
    const wordCount = assertWordLimit(rawText);
    const content = unwrap<{ id: string }>(
      await supabase
        .from("content_items")
        .insert({
          user_id: userId,
          source_type: "text",
          raw_text: rawText,
          word_count: wordCount,
          status: "processing"
        })
        .select("id")
        .single()
    );

    try {
      const generated = await AIStudyGenerator.generate(rawText);
      const keyPointRows = unwrap(
        await supabase
          .from("key_points")
          .insert(generated.key_points.map((kp) => ({
            content_item_id: content.id,
            text: kp.text,
            importance: kp.importance
          })))
          .select("id,text,importance")
      ) as KeyPointRow[];

      const keyPointIdByAiId = new Map<string, string>();
      generated.key_points.forEach((kp, index) => {
        const row = keyPointRows[index];
        if (row) keyPointIdByAiId.set(kp.id, row.id);
      });

      unwrap(
        await supabase.from("flashcards").insert(generated.flashcards.map((card) => ({
          content_item_id: content.id,
          related_kp_id: keyPointIdByAiId.get(card.related_kp) ?? null,
          front: card.front,
          back: card.back
        }))).select("id")
      );

      unwrap(
        await supabase.from("quiz_questions").insert(generated.mcq.map((question) => ({
          content_item_id: content.id,
          related_kp_id: keyPointIdByAiId.get(question.related_kp) ?? null,
          question: question.question,
          options: question.options,
          correct_index: question.correct,
          explanation: question.explanation,
          difficulty: question.difficulty
        }))).select("id")
      );

      unwrap(
        await supabase
          .from("content_items")
          .update({ title: generated.title, summary: generated.summary, status: "ready", error_message: null })
          .eq("id", content.id)
          .eq("user_id", userId)
          .select("id")
          .single()
      );

      return { content_item_id: content.id, status: "ready" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Study generation failed";
      await supabase
        .from("content_items")
        .update({ status: "failed", error_message: message.slice(0, 500) })
        .eq("id", content.id)
        .eq("user_id", userId);
      throw new HttpError(502, "Study generation failed");
    }
  }

  static async getSession(userId: string, contentId: string): Promise<StudySession> {
    const contentResult = await supabase
        .from("content_items")
        .select("id,title,summary,word_count,status,error_message")
        .eq("id", contentId)
        .eq("user_id", userId)
        .maybeSingle();
    if (contentResult.error) throw new Error(contentResult.error.message);
    if (!contentResult.data) throw new HttpError(404, "Content item not found");
    if (contentResult.data.status !== "ready") {
      throw new HttpError(409, `Content item is ${contentResult.data.status}`);
    }
    const content = contentResult.data as StudySession["content"];

    const [keyPoints, flashcards, quizQuestions] = await Promise.all([
      supabase.from("key_points").select("id,content_item_id,text,importance").eq("content_item_id", contentId).order("created_at"),
      supabase.from("flashcards").select("id,content_item_id,related_kp_id,front,back").eq("content_item_id", contentId).order("created_at"),
      supabase
        .from("quiz_questions")
        .select("id,content_item_id,related_kp_id,question,options,explanation,difficulty")
        .eq("content_item_id", contentId)
        .order("created_at")
    ]);

    return {
      content,
      key_points: unwrap(keyPoints),
      flashcards: unwrap(flashcards) as FlashcardRow[],
      quiz_questions: unwrap(quizQuestions) as Omit<QuizRow, "correct_index">[]
    };
  }

  static async assertOwned(userId: string, contentId: string) {
    const result = await supabase
      .from("content_items")
      .select("id")
      .eq("id", contentId)
      .eq("user_id", userId)
      .maybeSingle();
    if (result.error) throw new Error(result.error.message);
    if (!result.data) throw new HttpError(404, "Content item not found");
  }
}
