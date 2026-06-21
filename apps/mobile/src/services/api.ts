import type { ContentListItem, ResultSummary, StudySession } from "../types";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";
const DEV_USER_ID = process.env.EXPO_PUBLIC_DEV_USER_ID ?? "00000000-0000-0000-0000-000000000001";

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
    throw new Error("Không kết nối được backend. Kiểm tra API URL và mạng.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed: ${response.status}`);
  }
  if (data === null) {
    throw new Error("Backend trả response không hợp lệ");
  }
  return data as T;
}

/**
 * Upload a file (PDF or image) via multipart/form-data.
 * The file object should be { uri, name, type } as returned by Expo pickers.
 */
async function uploadFile(file: { uri: string; name: string; type: string }): Promise<{ content_item_id: string; status: string }> {
  const formData = new FormData();
  // React Native / Expo FormData accepts { uri, name, type } as a "blob-like" object
  formData.append("file", { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);

  let response: Response;
  try {
    response = await fetch(`${API_URL}/content/upload`, {
      method: "POST",
      headers: {
        "x-user-id": DEV_USER_ID
        // Do NOT set Content-Type here – let fetch set it with the multipart boundary automatically
      },
      body: formData
    });
  } catch {
    throw new Error("Không kết nối được backend. Kiểm tra API URL và mạng.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json") ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    throw new Error(data?.error ?? `Upload thất bại: ${response.status}`);
  }
  if (!data) {
    throw new Error("Backend trả response không hợp lệ sau upload");
  }
  return data as { content_item_id: string; status: string };
}

export const api = {
  listContent: () => request<{ items: ContentListItem[] }>("/content"),
  createContent: (rawText: string) => request<{ content_item_id: string; status: string }>("/content", {
    method: "POST",
    body: JSON.stringify({ raw_text: rawText })
  }),
  uploadFile,
  getSession: (id: string) => request<StudySession>(`/content/${id}/session`),
  recordAttempt: (body: {
    content_item_id: string;
    quiz_question_id?: string | null;
    flashcard_id?: string | null;
    related_kp_id?: string | null;
    answer_index?: number | null;
    is_correct?: boolean | null;
    time_spent_seconds?: number | null;
  }) => request<{ id: string; is_correct: boolean | null; related_kp_id: string | null; correct_index: number | null }>("/attempts", {
    method: "POST",
    body: JSON.stringify(body)
  }),
  getResult: (id: string) => request<ResultSummary>(`/content/${id}/result`),
  dueReviews: () => request<{ items: unknown[] }>("/review/due")
};
