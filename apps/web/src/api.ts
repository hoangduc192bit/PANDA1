import type { ContentListItem, DueReview, ResultSummary, StudySession } from "./types";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const DEV_USER_ID = import.meta.env.VITE_DEV_USER_ID ?? "00000000-0000-0000-0000-000000000001";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        "x-user-id": DEV_USER_ID,
        ...init?.headers
      }
    });
  } catch {
    throw new Error("Không kết nối được backend. Hãy kiểm tra API đang chạy ở cổng 4000.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error ?? data?.detail ?? `Yêu cầu thất bại (${response.status})`);
  }
  if (data === null) throw new Error("Backend trả về dữ liệu không hợp lệ.");
  return data as T;
}

export const api = {
  listContent: () => request<{ items: ContentListItem[] }>("/content"),
  createContent: (rawText: string) => request<{ content_item_id: string; status: string }>("/content", {
    method: "POST",
    body: JSON.stringify({ raw_text: rawText })
  }),
  getSession: (id: string) => request<StudySession>(`/content/${id}/session`),
  recordAttempt: (body: {
    content_item_id: string;
    quiz_question_id?: string;
    flashcard_id?: string;
    related_kp_id?: string | null;
    answer_index?: number;
    is_correct?: boolean;
    time_spent_seconds?: number;
  }) => request<{ is_correct: boolean; correct_index: number | null }>("/attempts", {
    method: "POST",
    body: JSON.stringify(body)
  }),
  getResult: (id: string) => request<ResultSummary>(`/content/${id}/result`),
  dueReviews: () => request<{ items: DueReview[] }>("/review/due")
};
