export type ContentStatus = "pending" | "processing" | "ready" | "failed";

export type ContentListItem = {
  id: string;
  title: string | null;
  summary: string | null;
  word_count: number;
  status: ContentStatus;
  error_message?: string | null;
  created_at?: string;
};

export type KeyPoint = {
  id: string;
  text: string;
  importance: number;
};

export type Flashcard = {
  id: string;
  related_kp_id: string | null;
  front: string;
  back: string;
};

export type QuizQuestion = {
  id: string;
  related_kp_id: string | null;
  question: string;
  options: string[];
  explanation: string | null;
  difficulty: "easy" | "medium" | "hard";
};

export type StudySession = {
  content: ContentListItem;
  key_points: KeyPoint[];
  flashcards: Flashcard[];
  quiz_questions: QuizQuestion[];
};

export type ResultSummary = {
  total_questions: number;
  correct_count: number;
  accuracy: number;
  weak_key_points: Array<{ id: string; text: string; wrong_count: number }>;
  next_review_at: string | null;
};

