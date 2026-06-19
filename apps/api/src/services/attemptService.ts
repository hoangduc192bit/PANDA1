import { supabase, unwrap } from "../db/supabase.js";
import { HttpError } from "../http/errors.js";
import { ContentService } from "./contentService.js";

type AttemptInput = {
  content_item_id: string;
  quiz_question_id?: string | null;
  flashcard_id?: string | null;
  related_kp_id?: string | null;
  answer_index?: number | null;
  is_correct?: boolean | null;
  time_spent_seconds?: number | null;
};

export class AttemptService {
  static async record(userId: string, input: AttemptInput) {
    await ContentService.assertOwned(userId, input.content_item_id);

    let isCorrect = input.is_correct ?? null;
    let relatedKpId = input.related_kp_id ?? null;
    let correctIndex: number | null = null;

    if (input.quiz_question_id) {
      const questionResult = await supabase
          .from("quiz_questions")
          .select("correct_index,related_kp_id")
          .eq("id", input.quiz_question_id)
          .eq("content_item_id", input.content_item_id)
          .maybeSingle();
      if (questionResult.error) throw new Error(questionResult.error.message);
      if (!questionResult.data) throw new HttpError(404, "Quiz question not found");
      const question = questionResult.data as { correct_index: number; related_kp_id: string | null };
      correctIndex = question.correct_index;
      if (input.answer_index !== null && input.answer_index !== undefined) {
        isCorrect = input.answer_index === question.correct_index;
      }
      relatedKpId = question.related_kp_id;
    }

    if (input.flashcard_id) {
      const flashcardResult = await supabase
        .from("flashcards")
        .select("related_kp_id")
        .eq("id", input.flashcard_id)
        .eq("content_item_id", input.content_item_id)
        .maybeSingle();
      if (flashcardResult.error) throw new Error(flashcardResult.error.message);
      if (!flashcardResult.data) throw new HttpError(404, "Flashcard not found");
      if (!input.quiz_question_id) {
        relatedKpId = flashcardResult.data.related_kp_id;
      }
    }

    const attempt = unwrap<{ id: string; is_correct: boolean | null; related_kp_id: string | null }>(
      await supabase
        .from("attempts")
        .insert({
          user_id: userId,
          content_item_id: input.content_item_id,
          flashcard_id: input.flashcard_id ?? null,
          quiz_question_id: input.quiz_question_id ?? null,
          related_kp_id: relatedKpId,
          answer_index: input.answer_index ?? null,
          is_correct: isCorrect,
          time_spent_seconds: input.time_spent_seconds ?? null
        })
        .select("id,is_correct,related_kp_id")
        .single()
    );

    return { ...attempt, correct_index: correctIndex };
  }
}
