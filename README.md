# 30-Minute Study App

## Web app

The web-first client lives in `apps/web` and uses the existing Express API.

Create `apps/web/.env` from `apps/web/.env.example`, then run the API and web client in separate terminals:

```bash
npm run dev:api
npm run dev:web
```

Open `http://localhost:5173`. Only `VITE_API_URL` and `VITE_DEV_USER_ID` belong in the web environment. Never expose the Supabase service role or an AI provider key through `VITE_*`.

MVP mobile app học nhanh bằng AI. Người dùng paste text, backend tạo tóm tắt, key points, flashcards, quiz, attempts, result summary và review schedule.

## Stack

- Mobile: React Native với Expo
- Backend: Node.js Express
- Database/Auth target: Supabase Postgres
- AI: provider abstraction cho `mock`, `openai`, `claude`
- Free/low-cost AI options: `gemini`, `openrouter`, `ollama`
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
- `AI_PROVIDER=openai`, `claude`, `gemini`, `openrouter`, hoặc `ollama`
- `AI_PROVIDER_API_KEY` làm fallback cho provider cần key nếu biến provider-specific chưa set
- `CORS_ORIGIN=*` cho mobile dev, hoặc origin cụ thể nếu chạy web/dev proxy

Server-side env:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `AI_PROVIDER`
- `AI_PROVIDER_API_KEY`
- `GEMINI_API_KEY`
- `OPENROUTER_API_KEY`
- `OLLAMA_BASE_URL`
- `OLLAMA_MODEL`
- `NODE_ENV`
- `ALLOW_DEV_USER_FALLBACK`
- `CORS_ORIGIN`

Expo public env:

- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_DEV_USER_ID`

Service role key và AI provider keys chỉ dùng ở backend. Không đưa các key này vào mobile client hoặc biến `EXPO_PUBLIC_*`.

## Chạy migration Supabase

Tạo Supabase project mới:

1. Vào Supabase dashboard và tạo project.
2. Lấy `Project URL` từ Project Settings.
3. Lấy `service_role` key cho backend server only.
4. Không đưa `service_role` key vào Expo/mobile env.

Chạy SQL trong:

```txt
supabase/migrations/202606190001_create_study_mvp.sql
supabase/migrations/202606190002_add_phase8_indexes.sql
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

Backend hiện dùng Supabase service role để ghi/đọc DB thông qua API server. RLS đã được bật và có policy select theo owner để sẵn sàng cho auth thật, nhưng service role bypass RLS theo thiết kế Supabase. Mobile không gọi Supabase trực tiếp bằng service role. Nếu sau này thêm `SUPABASE_ANON_KEY` vào mobile thì chỉ dùng cho Supabase Auth hoặc public-safe actions.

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

1. Đặt `AI_PROVIDER=gemini`, `openai`, `claude`, hoặc `openrouter`.
2. Điền key tương ứng.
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

MVP hỗ trợ hai đường auth:

- Nếu request có `Authorization: Bearer <supabase access token>`, backend verify token bằng Supabase Auth và dùng `data.user.id`.
- Nếu không có token, backend fallback sang `x-user-id` hoặc `DEV_USER_ID` khi `ALLOW_DEV_USER_FALLBACK=true` hoặc khi không chạy production.

Production không tự động dùng `DEV_USER_ID` nếu không bật rõ `ALLOW_DEV_USER_FALLBACK=true`. Để chạy gần production hơn, đặt:

```txt
NODE_ENV=production
ALLOW_DEV_USER_FALLBACK=false
```

## AI providers

`AI_PROVIDER=mock` tạo dữ liệu học giả lập từ text đầu vào. Dùng mode này để test end-to-end không cần API key.

`AI_PROVIDER=openai` gọi OpenAI Chat Completions JSON mode.

`AI_PROVIDER=claude` gọi Anthropic Messages API và parse JSON trả về.

`AI_PROVIDER=gemini` gọi Gemini API server-side. Mặc định:

```txt
GEMINI_MODEL=gemini-1.5-flash
GEMINI_API_KEY=your_google_ai_studio_key
```

Gemini Flash phù hợp demo rẻ/free-friendly, nhưng free tier có quota/rate limit và không nên xem là production plan cho nhiều user.

`AI_PROVIDER=openrouter` gọi endpoint OpenAI-compatible của OpenRouter. Mặc định:

```txt
OPENROUTER_MODEL=openrouter/free
OPENROUTER_API_KEY=your_openrouter_key
```

OpenRouter model free thay đổi theo account/quota. Nếu `openrouter/free` không khả dụng, đổi sang một model free hợp lệ trong OpenRouter dashboard.

`AI_PROVIDER=ollama` gọi local Ollama, không cần cloud API key. Mặc định:

```txt
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1
```

Cài và chạy Ollama:

```bash
ollama pull llama3.1
ollama serve
```

Sau đó chạy backend:

```bash
AI_PROVIDER=ollama npm run dev:api
```

Nếu Ollama chưa chạy hoặc model chưa pull, backend sẽ trả lỗi rõ từ provider và content item được mark `failed`.

Tất cả provider đều đi qua cùng validation/normalization: key points không rỗng, flashcards không rỗng, MCQ có đúng 4 options, correct index nằm trong `0..3`, và `related_kp` map về key point hợp lệ. Nếu provider lỗi hoặc JSON không sửa được sau retry, content được mark `failed`.

Test nhanh provider bằng sample:

```bash
npm run dev:api
npm run demo:sample -- short
```

Dùng cùng command cho `mock`, `gemini`, `openrouter`, hoặc `ollama` sau khi set env tương ứng.

Provider diagnostic không ghi DB:

```bash
npm run test:ai-provider
```

Gemini real readiness:

```bash
AI_PROVIDER=gemini GEMINI_API_KEY=your_google_ai_studio_key npm run test:ai-provider
AI_PROVIDER=gemini GEMINI_API_KEY=your_google_ai_studio_key npm run dev:api
npm run demo:sample -- short
```

Nếu Gemini bị quota/rate limit, backend sẽ trả lỗi provider rõ và content item được mark `failed`.

## E2E DB test với Supabase thật

Yêu cầu:

- Đã chạy migration trên Supabase project.
- `.env` có `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER=mock` hoặc provider thật.
- Backend đang chạy bằng `npm run dev:api`.

Chạy:

```bash
npm run test:e2e:db
```

Script sẽ:

1. Gọi `POST /content` bằng `short-study-sample.txt`.
2. Query Supabase thật để kiểm tra `content_items.status = ready`.
3. Kiểm tra có `key_points`, `flashcards`, `quiz_questions`.
4. Submit một vài quiz attempts qua API.
5. Gọi `GET /content/:id/result`.
6. Gọi `POST /review/schedule`.
7. Đặt `next_review_at` về quá khứ bằng service role để kiểm tra `GET /review/due`.

Nếu fail, script in step đang lỗi:

- `create content`
- `verify content_items`
- `verify key_points`
- `verify flashcards`
- `verify quiz_questions`
- `submit attempts`
- `get result`
- `create review schedule`
- `get due reviews`

Có thể truyền sample khác:

```bash
npm run test:e2e:db -- apps/api/samples/medium-study-sample.txt
```

## Deploy public readiness

Backend có thể deploy lên Render, Railway, Fly.io hoặc VPS Node.js. Set server env trên platform deploy:

```txt
NODE_ENV=production
ALLOW_DEV_USER_FALLBACK=false
CORS_ORIGIN=https://your-app-origin.example
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
AI_PROVIDER=gemini
GEMINI_API_KEY=...
```

Không dùng `CORS_ORIGIN=*` lâu dài khi public rộng. Chỉ dùng trong dev hoặc demo nội bộ.

Mobile gọi backend public bằng:

```txt
EXPO_PUBLIC_API_URL=https://your-backend.example
```

Không đưa `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, hoặc secret khác vào mobile bundle.

## Chưa làm trong MVP

- Auth thật bằng Supabase session trong mobile
- Video, YouTube/TikTok link, article link, PDF
- Push notification cho lịch ôn
- Payment, admin dashboard, social sharing
- Offline mode
- React Navigation routing chính thức
- Test tự động với database thật
