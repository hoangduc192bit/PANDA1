import { z } from "zod";

export const aiGenerationSchema = z.object({
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1),
  key_points: z.array(
    z.object({
      id: z.string().trim().min(1),
      text: z.string().trim().min(1),
      importance: z.number().int().min(1).max(5).default(1)
    })
  ).min(3).max(10),
  mcq: z.array(
    z.object({
      id: z.string().trim().min(1),
      question: z.string().trim().min(1),
      options: z.tuple([z.string(), z.string(), z.string(), z.string()]),
      correct: z.number().int().min(0).max(3),
      explanation: z.string().trim().min(1),
      related_kp: z.string().trim().min(1),
      difficulty: z.enum(["easy", "medium", "hard"]).default("medium")
    })
  ).min(4).max(8),
  flashcards: z.array(
    z.object({
      id: z.string().trim().min(1),
      front: z.string().trim().min(1),
      back: z.string().trim().min(1),
      related_kp: z.string().trim().min(1)
    })
  ).min(4).max(8)
});

export type ValidAiGeneration = z.infer<typeof aiGenerationSchema>;

