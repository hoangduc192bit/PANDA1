import { z } from "zod";

export const createContentSchema = z.object({
  raw_text: z.string().trim().min(1, "raw_text is required")
});

export const attemptSchema = z.object({
  content_item_id: z.string().uuid(),
  quiz_question_id: z.string().uuid().nullable().optional(),
  flashcard_id: z.string().uuid().nullable().optional(),
  related_kp_id: z.string().uuid().nullable().optional(),
  answer_index: z.number().int().min(0).max(3).nullable().optional(),
  is_correct: z.boolean().nullable().optional(),
  time_spent_seconds: z.number().int().min(0).nullable().optional()
});

export const reviewScheduleSchema = z.object({
  content_item_id: z.string().uuid(),
  accuracy: z.number().min(0).max(100).optional()
});

