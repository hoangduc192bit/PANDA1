import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  FilePlus2,
  Layers3,
  Library,
  LoaderCircle,
  Menu,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  X
} from "lucide-react";
import { api } from "./api";
import type { ContentListItem, DueReview, ResultSummary, StudySession } from "./types";

type View =
  | { name: "home" }
  | { name: "create" }
  | { name: "study"; contentId: string }
  | { name: "result"; contentId: string }
  | { name: "review" };

const navItems = [
  { name: "home" as const, label: "Thư viện", icon: Library },
  { name: "create" as const, label: "Tạo bài học", icon: FilePlus2 },
  { name: "review" as const, label: "Ôn tập", icon: RotateCcw }
];

export default function App() {
  const [view, setView] = useState<View>({ name: "home" });
  const [menuOpen, setMenuOpen] = useState(false);

  const navigate = (next: View) => {
    setView(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Brain size={22} strokeWidth={2} /></div>
          <div><strong>30-Minute</strong><span>Study workspace</span></div>
        </div>
        <nav aria-label="Điều hướng chính">
          {navItems.map(({ name, label, icon: Icon }) => (
            <button key={name} className={`nav-item ${view.name === name ? "active" : ""}`} onClick={() => navigate({ name })}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <Sparkles size={18} />
          <div><strong>AI study flow</strong><span>Tóm tắt, ghi nhớ, kiểm tra và ôn lại.</span></div>
        </div>
      </aside>

      <div className="main-column">
        <header className="mobile-header">
          <button className="icon-button" aria-label={menuOpen ? "Đóng menu" : "Mở menu"} onClick={() => setMenuOpen((value) => !value)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="mobile-brand"><Brain size={20} /><strong>30-Minute Study</strong></div>
          <span className="header-spacer" />
        </header>

        <main>
          {view.name === "home" && <HomePage onCreate={() => navigate({ name: "create" })} onStudy={(contentId) => navigate({ name: "study", contentId })} />}
          {view.name === "create" && <CreatePage onCreated={(contentId) => navigate({ name: "study", contentId })} />}
          {view.name === "study" && <StudyPage contentId={view.contentId} onBack={() => navigate({ name: "home" })} onResult={() => navigate({ name: "result", contentId: view.contentId })} />}
          {view.name === "result" && <ResultPage contentId={view.contentId} onLibrary={() => navigate({ name: "home" })} onRetry={() => navigate({ name: "study", contentId: view.contentId })} />}
          {view.name === "review" && <ReviewPage onStudy={(contentId) => navigate({ name: "study", contentId })} />}
        </main>
      </div>
      {menuOpen && <button className="menu-scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}
    </div>
  );
}

function HomePage({ onCreate, onStudy }: { onCreate: () => void; onStudy: (id: string) => void }) {
  const [items, setItems] = useState<ContentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listContent();
      setItems(response.items);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const readyCount = items.filter((item) => item.status === "ready").length;

  return (
    <Page>
      <div className="page-heading">
        <div><p className="kicker">Không gian học tập</p><h1>Học đúng trọng tâm.</h1><p>Biến tài liệu dài thành một phiên học có cấu trúc, dễ bắt đầu và dễ quay lại.</p></div>
        <button className="button primary" onClick={onCreate}><FilePlus2 size={18} />Tạo bài học</button>
      </div>

      <section className="overview-band" aria-label="Tổng quan">
        <div><span>Bài học sẵn sàng</span><strong>{readyCount}</strong></div>
        <div><span>Tổng tài liệu</span><strong>{items.length}</strong></div>
        <div><span>Nhịp học gợi ý</span><strong>30 phút</strong></div>
        <div className="overview-message"><Target size={20} /><span>Mỗi phiên đi từ hiểu ý chính đến tự kiểm tra.</span></div>
      </section>

      <section>
        <div className="section-heading"><div><h2>Thư viện của bạn</h2><p>Chọn một bài đã sẵn sàng để tiếp tục học.</p></div><button className="button ghost" disabled={loading} onClick={load}><RefreshCw size={17} className={loading ? "spin" : ""} />Làm mới</button></div>
        {loading ? <LessonSkeleton /> : error ? <ErrorState message={error} action={load} /> : items.length === 0 ? <EmptyState icon={BookOpen} title="Chưa có bài học" body="Tạo bài học đầu tiên từ một đoạn văn hoặc tài liệu bạn đang cần nắm vững." actionLabel="Tạo bài học" onAction={onCreate} /> : (
          <div className="lesson-list">
            {items.map((item) => (
              <button key={item.id} className="lesson-row" disabled={item.status !== "ready"} onClick={() => onStudy(item.id)}>
                <div className="lesson-icon"><BookOpen size={20} /></div>
                <div className="lesson-copy"><div className="lesson-title-line"><strong>{item.title || "Bài học đang xử lý"}</strong><StatusBadge status={item.status} /></div><span>{item.word_count.toLocaleString("vi-VN")} từ{item.created_at ? ` · ${formatDate(item.created_at)}` : ""}</span>{item.error_message && <small>{item.error_message}</small>}</div>
                <ChevronRight size={20} className="row-arrow" />
              </button>
            ))}
          </div>
        )}
      </section>
    </Page>
  );
}

function CreatePage({ onCreated }: { onCreated: (id: string) => void }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wordCount = useMemo(() => text.trim().split(/\s+/).filter(Boolean).length, [text]);
  const valid = wordCount > 0 && wordCount <= 8000;

  const submit = async () => {
    if (!valid || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.createContent(text);
      onCreated(response.content_item_id);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page narrow>
      <div className="page-heading create-heading"><div><p className="kicker">Tạo bài học</p><h1>Dán nội dung bạn muốn hiểu.</h1><p>AI sẽ giữ lại ý quan trọng nhất và tạo một lộ trình học theo thứ tự.</p></div></div>
      <div className="editor-shell">
        <label htmlFor="study-content">Nội dung nguồn</label>
        <textarea id="study-content" autoFocus value={text} onChange={(event) => setText(event.target.value)} placeholder="Dán ghi chú, chương sách hoặc bài viết vào đây..." maxLength={60000} />
        <div className="editor-footer">
          <div className={`word-count ${wordCount > 8000 ? "danger" : ""}`}><span>{wordCount.toLocaleString("vi-VN")} / 8.000 từ</span><span>{wordCount === 0 ? "Cần có nội dung để bắt đầu" : wordCount > 8000 ? "Nội dung vượt giới hạn" : "Sẵn sàng tạo bài"}</span></div>
          <button className="button primary create-button" disabled={!valid || loading} onClick={submit}>{loading ? <><LoaderCircle size={18} className="spin" />Đang phân tích...</> : <><Sparkles size={18} />Tạo phiên học</>}</button>
        </div>
      </div>
      {error && <InlineError message={error} />}
      <div className="process-line"><div><span>1</span><strong>Tóm tắt</strong></div><div><span>2</span><strong>Ý chính</strong></div><div><span>3</span><strong>Flashcards</strong></div><div><span>4</span><strong>Quiz</strong></div></div>
    </Page>
  );
}

const studySteps = ["Tóm tắt", "Ý chính", "Flashcards", "Quiz"];

function StudyPage({ contentId, onBack, onResult }: { contentId: string; onBack: () => void; onResult: () => void }) {
  const [session, setSession] = useState<StudySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [cardSubmitting, setCardSubmitting] = useState(false);
  const [cardProgress, setCardProgress] = useState<Record<string, boolean>>({});
  const [quizIndex, setQuizIndex] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [answerCorrect, setAnswerCorrect] = useState<boolean | null>(null);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(Date.now());

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.getSession(contentId).then((data) => active && setSession(data)).catch((cause) => active && setError(messageOf(cause))).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [contentId]);

  if (loading) return <Page><StudySkeleton /></Page>;
  if (error || !session) return <Page><ErrorState message={error ?? "Không tìm thấy phiên học."} action={onBack} actionLabel="Về thư viện" /></Page>;

  const card = session.flashcards[cardIndex];
  const question = session.quiz_questions[quizIndex];
  const recordCard = async (remembered: boolean) => {
    if (!card || cardSubmitting) return;
    setCardSubmitting(true); setActionError(null);
    try {
      await api.recordAttempt({ content_item_id: contentId, flashcard_id: card.id, related_kp_id: card.related_kp_id, is_correct: remembered });
      setCardProgress((value) => ({ ...value, [card.id]: remembered }));
      setFlipped(false);
      if (cardIndex < session.flashcards.length - 1) setCardIndex((value) => value + 1);
    } catch (cause) { setActionError(messageOf(cause)); } finally { setCardSubmitting(false); }
  };
  const recordAnswer = async (selected: number) => {
    if (!question || answer !== null || quizSubmitting) return;
    setQuizSubmitting(true); setActionError(null);
    try {
      const result = await api.recordAttempt({ content_item_id: contentId, quiz_question_id: question.id, related_kp_id: question.related_kp_id, answer_index: selected, time_spent_seconds: Math.max(1, Math.round((Date.now() - startedAt) / 1000)) });
      setAnswer(selected); setCorrectIndex(result.correct_index); setAnswerCorrect(result.is_correct);
    } catch (cause) { setActionError(messageOf(cause)); } finally { setQuizSubmitting(false); }
  };
  const nextQuestion = () => {
    if (quizIndex === session.quiz_questions.length - 1) return onResult();
    setQuizIndex((value) => value + 1); setAnswer(null); setCorrectIndex(null); setAnswerCorrect(null); setStartedAt(Date.now()); setActionError(null);
  };

  return (
    <Page>
      <button className="back-link" onClick={onBack}><ArrowLeft size={17} />Thư viện</button>
      <div className="study-title"><div><p className="kicker">Phiên học</p><h1>{session.content.title || "Bài học"}</h1></div><span>{session.content.word_count.toLocaleString("vi-VN")} từ</span></div>
      <div className="stepper" aria-label="Tiến trình học">{studySteps.map((label, index) => <button key={label} className={`${index === step ? "current" : ""} ${index < step ? "done" : ""}`} onClick={() => setStep(index)}><span>{index < step ? <Check size={15} /> : index + 1}</span><strong>{label}</strong></button>)}</div>
      {actionError && <InlineError message={actionError} />}

      {step === 0 && <StudyPanel icon={BookOpen} eyebrow="Bước 1 · Nắm bức tranh lớn" title="Tóm tắt"><p className="summary-copy">{session.content.summary || "Bài học chưa có phần tóm tắt."}</p><PanelActions next={() => setStep(1)} /></StudyPanel>}
      {step === 1 && <StudyPanel icon={Target} eyebrow="Bước 2 · Chốt điều cần nhớ" title={`${session.key_points.length} ý chính`}><div className="key-point-list">{session.key_points.map((point, index) => <article key={point.id}><span>{String(index + 1).padStart(2, "0")}</span><div><strong>{point.text}</strong><small>Mức quan trọng {point.importance}/5</small></div></article>)}</div><PanelActions previous={() => setStep(0)} next={() => setStep(2)} /></StudyPanel>}
      {step === 2 && <StudyPanel icon={Layers3} eyebrow="Bước 3 · Chủ động nhớ lại" title="Flashcards"><div className="card-meta"><span>Thẻ {session.flashcards.length ? cardIndex + 1 : 0}/{session.flashcards.length}</span><span>{Object.values(cardProgress).filter(Boolean).length} đã nhớ</span></div>{card ? <><button className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped((value) => !value)}><small>{flipped ? "Câu trả lời" : "Câu hỏi"}</small><strong>{flipped ? card.back : card.front}</strong><span>Nhấp để {flipped ? "xem câu hỏi" : "lật thẻ"}</span></button><div className="card-actions"><button className="button secondary" disabled={cardSubmitting} onClick={() => recordCard(false)}><X size={18} />Chưa nhớ</button><button className="button primary" disabled={cardSubmitting} onClick={() => recordCard(true)}>{cardSubmitting ? <LoaderCircle size={18} className="spin" /> : <Check size={18} />}Đã nhớ</button></div></> : <EmptyState icon={Layers3} title="Chưa có flashcard" body="Bạn vẫn có thể chuyển sang phần quiz." />}<PanelActions previous={() => setStep(1)} next={() => setStep(3)} nextLabel="Bắt đầu quiz" /></StudyPanel>}
      {step === 3 && <StudyPanel icon={Brain} eyebrow="Bước 4 · Kiểm tra mức hiểu" title={`Câu ${session.quiz_questions.length ? quizIndex + 1 : 0}/${session.quiz_questions.length}`}>{question ? <><div className="quiz-progress"><span style={{ width: `${((quizIndex + 1) / session.quiz_questions.length) * 100}%` }} /></div><h2 className="question-title">{question.question}</h2><div className="answer-list">{question.options.map((option, index) => { const state = answer !== null && index === correctIndex ? "correct" : answer === index && answerCorrect === false ? "wrong" : ""; return <button key={`${question.id}-${index}`} className={state} disabled={answer !== null || quizSubmitting} onClick={() => recordAnswer(index)}><span>{String.fromCharCode(65 + index)}</span><strong>{option}</strong>{state === "correct" && <Check size={19} />}{state === "wrong" && <X size={19} />}</button>; })}</div>{quizSubmitting && <div className="saving-line"><LoaderCircle size={17} className="spin" />Đang chấm câu trả lời...</div>}{answer !== null && <div className={`explanation ${answerCorrect ? "success" : "error"}`}><div>{answerCorrect ? <Check size={19} /> : <CircleAlert size={19} />}<strong>{answerCorrect ? "Chính xác" : "Chưa đúng"}</strong></div><p>{question.explanation || "Đáp án đúng đã được đánh dấu phía trên."}</p><button className="button primary" onClick={nextQuestion}>{quizIndex === session.quiz_questions.length - 1 ? "Xem kết quả" : "Câu tiếp theo"}<ArrowRight size={18} /></button></div>}</> : <EmptyState icon={Brain} title="Chưa có câu hỏi" body="Không có quiz cho bài học này." actionLabel="Xem kết quả" onAction={onResult} />}</StudyPanel>}
    </Page>
  );
}

function ResultPage({ contentId, onLibrary, onRetry }: { contentId: string; onLibrary: () => void; onRetry: () => void }) {
  const [result, setResult] = useState<ResultSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.getResult(contentId).then(setResult).catch((cause) => setError(messageOf(cause))); }, [contentId]);
  if (error) return <Page><ErrorState message={error} action={onRetry} /></Page>;
  if (!result) return <Page><StudySkeleton /></Page>;
  return <Page narrow><div className="result-hero"><div className="result-icon"><Target size={26} /></div><p className="kicker">Hoàn thành phiên học</p><h1>{result.accuracy}%</h1><p>{result.correct_count}/{result.total_questions} câu trả lời đúng</p></div><section className="result-grid"><div><span>Độ chính xác</span><strong>{result.accuracy}%</strong></div><div><span>Lần ôn tiếp theo</span><strong>{result.next_review_at ? formatDate(result.next_review_at) : "Chưa lên lịch"}</strong></div></section><section className="weak-section"><div className="section-heading"><div><h2>Phần cần củng cố</h2><p>Dựa trên các câu bạn vừa trả lời sai.</p></div></div>{result.weak_key_points.length ? result.weak_key_points.map((point) => <div className="weak-row" key={point.id}><CircleAlert size={19} /><span>{point.text}</span><strong>{point.wrong_count} lần sai</strong></div>) : <div className="all-good"><Check size={20} /><span>Chưa phát hiện điểm yếu trong phiên này.</span></div>}</section><div className="result-actions"><button className="button secondary" onClick={onRetry}><RotateCcw size={18} />Học lại</button><button className="button primary" onClick={onLibrary}>Về thư viện<ArrowRight size={18} /></button></div></Page>;
}

function ReviewPage({ onStudy }: { onStudy: (id: string) => void }) {
  const [items, setItems] = useState<DueReview[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const load = async () => { setLoading(true); setError(null); try { setItems((await api.dueReviews()).items); } catch (cause) { setError(messageOf(cause)); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  return <Page><div className="page-heading"><div><p className="kicker">Lịch ôn</p><h1>Cần ôn hôm nay.</h1><p>Quay lại đúng thời điểm giúp kiến thức ở lại lâu hơn.</p></div></div>{loading ? <LessonSkeleton /> : error ? <ErrorState message={error} action={load} /> : items.length === 0 ? <EmptyState icon={Clock3} title="Hôm nay chưa có bài đến hạn" body="Hoàn thành một bài quiz để hệ thống lên lịch ôn phù hợp." /> : <div className="lesson-list">{items.map((item) => <button className="lesson-row" key={item.id} onClick={() => item.content_items && onStudy(item.content_items.id)}><div className="lesson-icon"><RotateCcw size={20} /></div><div className="lesson-copy"><strong>{item.content_items?.title || "Bài ôn"}</strong><span>Đến hạn {formatDate(item.next_review_at)}</span></div><ChevronRight size={20} /></button>)}</div>}</Page>;
}

function Page({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) { return <div className={`page ${narrow ? "page-narrow" : ""}`}>{children}</div>; }
function StudyPanel({ icon: Icon, eyebrow, title, children }: { icon: typeof Brain; eyebrow: string; title: string; children: React.ReactNode }) { return <section className="study-panel"><div className="panel-heading"><div className="panel-icon"><Icon size={20} /></div><div><p>{eyebrow}</p><h2>{title}</h2></div></div>{children}</section>; }
function PanelActions({ previous, next, nextLabel = "Tiếp tục" }: { previous?: () => void; next?: () => void; nextLabel?: string }) { return <div className="panel-actions">{previous ? <button className="button ghost" onClick={previous}><ArrowLeft size={17} />Quay lại</button> : <span />}{next && <button className="button primary" onClick={next}>{nextLabel}<ArrowRight size={17} /></button>}</div>; }
function StatusBadge({ status }: { status: string }) { const label = status === "ready" ? "Sẵn sàng" : status === "failed" ? "Có lỗi" : "Đang xử lý"; return <span className={`status status-${status}`}>{label}</span>; }
function InlineError({ message }: { message: string }) { return <div className="inline-error"><CircleAlert size={18} /><span>{message}</span></div>; }
function ErrorState({ message, action, actionLabel = "Thử lại" }: { message: string; action: () => void; actionLabel?: string }) { return <div className="state"><div className="state-icon error"><CircleAlert size={24} /></div><h2>Không tải được dữ liệu</h2><p>{message}</p><button className="button secondary" onClick={action}><RefreshCw size={17} />{actionLabel}</button></div>; }
function EmptyState({ icon: Icon, title, body, actionLabel, onAction }: { icon: typeof Brain; title: string; body: string; actionLabel?: string; onAction?: () => void }) { return <div className="state"><div className="state-icon"><Icon size={24} /></div><h2>{title}</h2><p>{body}</p>{actionLabel && onAction && <button className="button primary" onClick={onAction}>{actionLabel}<ArrowRight size={17} /></button>}</div>; }
function LessonSkeleton() { return <div className="skeleton-list">{[1, 2, 3].map((item) => <div className="skeleton-row" key={item}><span /><div><i /><i /></div></div>)}</div>; }
function StudySkeleton() { return <div className="study-skeleton"><i /><i /><div /><div /></div>; }
function messageOf(cause: unknown) { return cause instanceof Error ? cause.message : "Đã có lỗi xảy ra."; }
function formatDate(value: string) { return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value)); }
