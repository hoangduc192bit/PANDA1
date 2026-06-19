export type ContentStatus = "pending" | "processing" | "ready" | "failed";
export type Difficulty = "easy" | "medium" | "hard";

export type ContentItem = {
  id: string;
  title: string | null;
  summary: string | null;
  word_count: number;
  status: ContentStatus;
  error_message?: string | null;
};

export type KeyPoint = {
  id: string;
  content_item_id?: string;
  text: string;
  importance: number;
};

export type Flashcard = {
  id: string;
  content_item_id?: string;
  related_kp_id: string | null;
  front: string;
  back: string;
};

export type QuizQuestion = {
  id: string;
  content_item_id?: string;
  related_kp_id: string | null;
  question: string;
  options: string[];
  correct_index?: number;
  explanation: string | null;
  difficulty: Difficulty;
};

export type StudySession = {
  content: ContentItem;
  key_points: KeyPoint[];
  flashcards: Flashcard[];
  quiz_questions: QuizQuestion[];
};

export type StudyGenerationResult = {
  title: string;
  summary: string;
  key_points: Array<{
    id: string;
    text: string;
    importance: number;
  }>;
  mcq: Array<{
    id: string;
    question: string;
    options: [string, string, string, string];
    correct: number;
    explanation: string;
    related_kp: string;
    difficulty: Difficulty;
  }>;
  flashcards: Array<{
    id: string;
    front: string;
    back: string;
    related_kp: string;
  }>;
};

export type ResultSummary = {
  total_questions: number;
  correct_count: number;
  accuracy: number;
  weak_key_points: Array<{
    id: string;
    text: string;
    wrong_count: number;
  }>;
  next_review_at: string | null;
};

