import { supabase, unwrap } from "../db/supabase.js";
import { ContentService } from "./contentService.js";

export function nextReviewForAccuracy(accuracy: number, from = new Date()): Date {
  const next = new Date(from);
  if (accuracy >= 80) {
    next.setDate(next.getDate() + 3);
  } else if (accuracy >= 50) {
    next.setDate(next.getDate() + 1);
  } else {
    next.setHours(next.getHours() + 6);
  }
  return next;
}

export class ReviewService {
  static async schedule(userId: string, contentId: string, accuracy: number) {
    await ContentService.assertOwned(userId, contentId);
    const nextReviewAt = nextReviewForAccuracy(accuracy);
    const stage = accuracy >= 80 ? 2 : accuracy >= 50 ? 1 : 0;
    const result = unwrap<{ id: string; next_review_at: string; interval_stage: number; repetition_count: number }>(
      await supabase
        .from("review_schedule")
        .upsert({
          user_id: userId,
          content_item_id: contentId,
          next_review_at: nextReviewAt.toISOString(),
          last_reviewed_at: new Date().toISOString(),
          interval_stage: stage,
          repetition_count: stage + 1
        }, { onConflict: "user_id,content_item_id" })
        .select("id,next_review_at,interval_stage,repetition_count")
        .single()
    );
    return result;
  }

  static async due(userId: string) {
    const result = await supabase
      .from("review_schedule")
      .select("id,next_review_at,interval_stage,repetition_count,content_items(id,title,summary,word_count,status)")
      .eq("user_id", userId)
      .lte("next_review_at", new Date().toISOString())
      .order("next_review_at", { ascending: true });
    return unwrap(result);
  }
}
