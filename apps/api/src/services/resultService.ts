import type { ResultSummary } from "@study/shared";
import { supabase, unwrap } from "../db/supabase.js";
import { ContentService } from "./contentService.js";
import { ReviewService } from "./reviewService.js";

export class ResultService {
  static async get(userId: string, contentId: string): Promise<ResultSummary> {
    await ContentService.assertOwned(userId, contentId);

    const questions = unwrap(
      await supabase
        .from("quiz_questions")
        .select("id")
        .eq("content_item_id", contentId)
    ) as Array<{ id: string }>;

    const attempts = unwrap(
      await supabase
        .from("attempts")
        .select("quiz_question_id,is_correct,related_kp_id")
        .eq("content_item_id", contentId)
        .eq("user_id", userId)
        .not("quiz_question_id", "is", null)
        .order("attempted_at", { ascending: false })
    ) as Array<{ quiz_question_id: string; is_correct: boolean | null; related_kp_id: string | null }>;

    const latestByQuestion = new Map<string, { is_correct: boolean | null; related_kp_id: string | null }>();
    for (const attempt of attempts) {
      if (!latestByQuestion.has(attempt.quiz_question_id)) {
        latestByQuestion.set(attempt.quiz_question_id, attempt);
      }
    }

    const correctCount = Array.from(latestByQuestion.values()).filter((attempt) => attempt.is_correct === true).length;
    const totalQuestions = questions.length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    const wrongCounts = new Map<string, number>();
    for (const attempt of latestByQuestion.values()) {
      if (attempt.is_correct === false && attempt.related_kp_id) {
        wrongCounts.set(attempt.related_kp_id, (wrongCounts.get(attempt.related_kp_id) ?? 0) + 1);
      }
    }

    const weakIds = Array.from(wrongCounts.keys());
    const weakKeyPoints = weakIds.length === 0
      ? []
      : unwrap(
        await supabase
          .from("key_points")
          .select("id,text")
          .in("id", weakIds)
      ).map((kp: { id: string; text: string }) => ({
        id: kp.id,
        text: kp.text,
        wrong_count: wrongCounts.get(kp.id) ?? 0
      }));

    const schedule = await ReviewService.schedule(userId, contentId, accuracy);

    return {
      total_questions: totalQuestions,
      correct_count: correctCount,
      accuracy,
      weak_key_points: weakKeyPoints,
      next_review_at: schedule.next_review_at
    };
  }
}

