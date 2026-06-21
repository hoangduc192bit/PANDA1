export type { ContentItem, Flashcard, KeyPoint, QuizQuestion, ResultSummary, StudySession } from "@study/shared";

export type ContentListItem = import("@study/shared").ContentItem & {
  created_at?: string;
};

export type DueReview = {
  id: string;
  next_review_at: string;
  content_items: { id: string; title: string | null } | null;
};
