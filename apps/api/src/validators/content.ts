import { z } from "zod";
import { countWords } from "../utils/text.js";

export const idParamSchema = z.object({
  id: z.string().uuid()
});

export const createContentSchema = z.object({
  raw_text: z.string().trim().min(1, "raw_text is required")
}).superRefine((value, ctx) => {
  const wordCount = countWords(value.raw_text);
  if (wordCount > 8000) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["raw_text"],
      message: "raw_text must be 8000 words or fewer"
    });
  }
});

export const attemptSchema = z.object({
  content_item_id: z.string().uuid(),
  quiz_question_id: z.string().uuid().nullable().optional(),
  flashcard_id: z.string().uuid().nullable().optional(),
  related_kp_id: z.string().uuid().nullable().optional(),
  answer_index: z.number().int().min(0).max(3).nullable().optional(),
  is_correct: z.boolean().nullable().optional(),
  time_spent_seconds: z.number().int().min(0).nullable().optional()
}).superRefine((value, ctx) => {
  if (!value.quiz_question_id && !value.flashcard_id) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "quiz_question_id or flashcard_id is required"
    });
  }
  if (value.quiz_question_id && value.answer_index === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["answer_index"],
      message: "answer_index is required for quiz attempts"
    });
  }
});

export const reviewScheduleSchema = z.object({
  content_item_id: z.string().uuid(),
  accuracy: z.number().min(0).max(100).optional()
});
