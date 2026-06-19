# 30-Minute Study App

MVP mobile app học nhanh bằng AI. Người dùng paste text, backend tạo tóm tắt, key points, flashcards, quiz, attempts, result summary và review schedule.

## Stack

- Mobile: React Native với Expo
- Backend: Node.js Express
- Database/Auth target: Supabase Postgres
- AI: provider abstraction cho `mock`, `openai`, `claude`
- Validation: Zod ở backend

## Cấu trúc

```txt
apps/
  api/
    src/
      routes/
      services/
      db/
      validators/
      server.ts
  mobile/
    App.tsx
    src/services/api.ts
packages/
  shared/
supabase/
  migrations/
```

## Cài đặt

```bash
npm install
cp .env.example .env
```

Điền `.env`:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AI_PROVIDER=mock` để chạy không cần AI key
- `AI_PROVIDER=openai` hoặc `AI_PROVIDER=claude` khi có `AI_PROVIDER_API_KEY`
- `CORS_ORIGIN=*` cho mobile dev, hoặc origin cụ thể nếu chạy web/dev proxy

Service role key chỉ dùng ở backend. Không đưa key này vào mobile client.

## Chạy migration Supabase

Chạy SQL trong:

```txt
supabase/migrations/202606190001_create_study_mvp.sql
```

Cách nhanh nhất trong MVP là mở Supabase SQL Editor và chạy toàn bộ file. Nếu dùng Supabase CLI:

```bash
supabase db push
```

Seed demo nhanh:

```txt
supabase/seed.sql
```

File seed tạo một bài học `ready`, flashcards, quiz và review schedule tới hạn cho `DEV_USER_ID` mặc định.

## Demo QA flow

Sample text có sẵn trong:

```txt
apps/api/samples/short-study-sample.txt   # 352 từ
apps/api/samples/medium-study-sample.txt  # 1546 từ
apps/api/samples/long-study-sample.txt    # 4880 từ
```

Chạy backend trước:

```bash
npm run dev:api
```

Tạo lesson bằng sample qua API:

```bash
npm run demo:sample -- short
npm run demo:sample -- medium
npm run demo:sample -- long
```

Script đọc file sample và gọi đúng endpoint `POST /content`, không bypass validation hoặc database save. Có thể đổi backend URL:

```bash
API_URL=http://localhost:4000 npm run demo:sample -- short
```

QA nhanh với mock provider:

1. Đặt `AI_PROVIDER=mock`.
2. Chạy `npm run dev:api`.
3. Chạy `npm run demo:sample -- short`.
4. Mở mobile, vào Home, mở lesson vừa tạo.
5. Kiểm tra thứ tự học: Summary, Ý chính, Flashcards, Quiz, Tổng kết.
6. Trả lời quiz, kiểm tra đáp án đúng và explanation hiện sau khi chọn.
7. Mở Review để kiểm tra item tới hạn sau khi có result.

QA với provider thật:

1. Đặt `AI_PROVIDER=openai` hoặc `AI_PROVIDER=claude`.
2. Điền `AI_PROVIDER_API_KEY`.
3. Bắt đầu với `npm run demo:sample -- short` để kiểm tra prompt và chi phí thấp.
4. Kiểm tra output: summary ngắn, key points không trùng, flashcards dễ học, quiz có 4 options và explanation rõ.
5. Sau khi short ổn, chạy medium rồi long để kiểm tra khả năng ưu tiên ý quan trọng.

## Chạy backend

```bash
npm run dev:api
```

Backend mặc định chạy tại:

```txt
http://localhost:4000
```

Health check:

```txt
GET /health
```

## Chạy mobile

```bash
npm run dev:mobile
```

Nếu chạy trên Android emulator, đổi `EXPO_PUBLIC_API_URL` thành host phù hợp, ví dụ:

```txt
EXPO_PUBLIC_API_URL=http://10.0.2.2:4000
```

## API chính

### `GET /content`

Trả danh sách bài học của user hiện tại.

### `POST /content`

Tạo bài học từ text.

```json
{
  "raw_text": "noi dung user paste"
}
```

Response:

```json
{
  "content_item_id": "uuid",
  "status": "ready"
}
```

### `GET /content/:id/session`

Trả dữ liệu để mobile hiển thị summary, key points, flashcards và quiz.

### `POST /attempts`

Ghi nhận attempt. Với quiz, backend tự kiểm tra đáp án bằng `correct_index`, không tin hoàn toàn client.

```json
{
  "content_item_id": "uuid",
  "quiz_question_id": "uuid",
  "flashcard_id": null,
  "related_kp_id": "uuid",
  "answer_index": 1,
  "time_spent_seconds": 12
}
```

### `GET /content/:id/result`

Tính tổng số câu, số câu đúng, accuracy, key points yếu và tạo/cập nhật lịch ôn.

### `POST /review/schedule`

Tạo hoặc cập nhật lịch ôn. Nếu không truyền accuracy, backend tự tính result trước.

```json
{
  "content_item_id": "uuid",
  "accuracy": 75
}
```

### `GET /review/due`

Trả danh sách content đã tới hạn ôn lại.

## Auth trong MVP

MVP dùng `x-user-id` header hoặc `DEV_USER_ID` để giả lập user. Cấu trúc service đã tách `getUserId()` để sau này thay bằng Supabase Auth session/JWT mà không phải sửa business logic.

## AI mode

`AI_PROVIDER=mock` tạo dữ liệu học giả lập từ text đầu vào. Dùng mode này để test end-to-end không cần API key.

`AI_PROVIDER=openai` gọi OpenAI Chat Completions JSON mode.

`AI_PROVIDER=claude` gọi Anthropic Messages API và parse JSON trả về.

## Chưa làm trong MVP

- Auth thật bằng Supabase session trong mobile
- Video, YouTube/TikTok link, article link, PDF
- Push notification cho lịch ôn
- Payment, admin dashboard, social sharing
- Offline mode
- React Navigation routing chính thức
- Test tự động với database thật
