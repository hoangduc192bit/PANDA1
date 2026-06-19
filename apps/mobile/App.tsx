import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { api } from "./src/services/api";
import type { ContentListItem, ResultSummary, StudySession } from "./src/types";

type Screen =
  | { name: "home" }
  | { name: "create" }
  | { name: "study"; contentId: string }
  | { name: "result"; contentId: string }
  | { name: "review" };

const sampleText =
  "Paste a paragraph here. The backend mock AI can turn it into a summary, key points, flashcards, quiz questions, attempts, and a review schedule.";

export default function App() {
  const [screen, setScreen] = useState<Screen>({ name: "home" });

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.shell}>
        <TopBar onHome={() => setScreen({ name: "home" })} onReview={() => setScreen({ name: "review" })} />
        {screen.name === "home" && <HomeScreen openCreate={() => setScreen({ name: "create" })} openStudy={(id) => setScreen({ name: "study", contentId: id })} />}
        {screen.name === "create" && <CreateScreen onCreated={(id) => setScreen({ name: "study", contentId: id })} />}
        {screen.name === "study" && <StudyScreen contentId={screen.contentId} openResult={() => setScreen({ name: "result", contentId: screen.contentId })} />}
        {screen.name === "result" && <ResultScreen contentId={screen.contentId} restart={() => setScreen({ name: "study", contentId: screen.contentId })} />}
        {screen.name === "review" && <ReviewScreen openStudy={(id) => setScreen({ name: "study", contentId: id })} />}
      </View>
    </SafeAreaView>
  );
}

function TopBar({ onHome, onReview }: { onHome: () => void; onReview: () => void }) {
  return (
    <View style={styles.topBar}>
      <Pressable onPress={onHome} style={styles.brandButton}>
        <Text style={styles.brand}>30-Min Study</Text>
      </Pressable>
      <Pressable onPress={onReview} style={styles.secondaryButton}>
        <Text style={styles.secondaryButtonText}>Ôn tập</Text>
      </Pressable>
    </View>
  );
}

function HomeScreen({ openCreate, openStudy }: { openCreate: () => void; openStudy: (id: string) => void }) {
  const [items, setItems] = useState<ContentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listContent();
      setItems(response.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được danh sách");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heroPanel}>
        <Text style={styles.eyebrow}>MVP học nhanh bằng AI</Text>
        <Text style={styles.title}>Biến text thành một phiên học 30 phút.</Text>
        <Text style={styles.body}>Paste nội dung, tạo tóm tắt, flashcards, quiz và lịch ôn lại trong một luồng gọn.</Text>
        <Pressable onPress={openCreate} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Tạo bài học mới</Text>
        </Pressable>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Bài học đã tạo</Text>
        <Pressable onPress={load} style={styles.textButton}>
          <Text style={styles.textButtonLabel}>Tải lại</Text>
        </Pressable>
      </View>

      {loading && <LoadingBlock label="Đang tải bài học" />}
      {error && <ErrorBlock message={error} />}
      {!loading && !error && items.length === 0 && <EmptyBlock title="Chưa có bài học" body="Tạo bài đầu tiên từ một đoạn text ngắn để kiểm tra end-to-end." />}

      {items.map((item) => (
        <Pressable key={item.id} disabled={item.status !== "ready"} onPress={() => openStudy(item.id)} style={[styles.listItem, item.status !== "ready" && styles.disabledOption]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>{item.title ?? "Bài học đang xử lý"}</Text>
            <Text style={styles.itemMeta}>{item.word_count} từ · {item.status === "ready" ? "chạm để học" : item.status === "failed" ? "cần tạo lại" : "đợi xử lý xong"}</Text>
            {item.error_message ? <Text style={styles.errorText}>{item.error_message}</Text> : null}
          </View>
          <StatusPill status={item.status} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function CreateScreen({ onCreated }: { onCreated: (id: string) => void }) {
  const [rawText, setRawText] = useState(sampleText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wordCount = useMemo(() => rawText.trim().split(/\s+/).filter(Boolean).length, [rawText]);
  const canSubmit = wordCount > 0 && wordCount <= 8000 && !loading;
  const wordCounterLabel = wordCount === 0
    ? "Cần nhập nội dung"
    : wordCount > 8000
      ? "Vượt giới hạn MVP"
      : "Sẵn sàng tạo bài học";

  async function submit() {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.createContent(rawText);
      onCreated(response.content_item_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được bài học");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Tạo bài học</Text>
      <Text style={styles.body}>MVP chỉ nhận text. Giới hạn 8.000 từ để giữ thời gian xử lý ổn định.</Text>
      <TextInput
        value={rawText}
        onChangeText={setRawText}
        multiline
        textAlignVertical="top"
        placeholder="Paste nội dung cần học..."
        placeholderTextColor="#7b8a83"
        style={styles.textArea}
      />
      <View style={styles.rowBetween}>
        <Text style={[styles.itemMeta, (wordCount === 0 || wordCount > 8000) && styles.errorText]}>{wordCount} / 8000 từ · {wordCounterLabel}</Text>
        {loading ? <ActivityIndicator color="#087f5b" /> : null}
      </View>
      {error && <ErrorBlock message={error} />}
      <Pressable onPress={submit} disabled={!canSubmit} style={[styles.primaryButton, !canSubmit && styles.disabledButton]}>
        <Text style={styles.primaryButtonText}>{loading ? "Đang tạo..." : "Tạo bài học"}</Text>
      </Pressable>
    </ScrollView>
  );
}

function StudyScreen({ contentId, openResult }: { contentId: string; openResult: () => void }) {
  const [session, setSession] = useState<StudySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flashIndex, setFlashIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [correctIndex, setCorrectIndex] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [flashSubmitting, setFlashSubmitting] = useState(false);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [lastFlashResult, setLastFlashResult] = useState<"remembered" | "missed" | null>(null);

  useEffect(() => {
    let alive = true;
    api.getSession(contentId)
      .then((data) => alive && setSession(data))
      .catch((err) => alive && setError(err instanceof Error ? err.message : "Không tải được phiên học"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [contentId]);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [quizIndex]);

  if (loading) return <LoadingBlock label="Đang mở phiên học" />;
  if (error || !session) return <ErrorBlock message={error ?? "Không có dữ liệu"} />;

  const flashcard = session.flashcards[flashIndex];
  const question = session.quiz_questions[quizIndex];
  const quizCount = session.quiz_questions.length;

  async function recordFlashcard(remembered: boolean) {
    if (!session || !flashcard || flashSubmitting) return;
    setFlashSubmitting(true);
    setActionError(null);
    try {
      await api.recordAttempt({
        content_item_id: contentId,
        flashcard_id: flashcard.id,
        related_kp_id: flashcard.related_kp_id,
        is_correct: remembered,
        time_spent_seconds: null
      });
      setShowBack(false);
      setLastFlashResult(remembered ? "remembered" : "missed");
      setFlashIndex((value) => Math.min(value + 1, session.flashcards.length - 1));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không lưu được flashcard attempt");
    } finally {
      setFlashSubmitting(false);
    }
  }

  async function answer(index: number) {
    if (!session || !question || selectedIndex !== null || quizSubmitting) return;
    setQuizSubmitting(true);
    setActionError(null);
    try {
      const attempt = await api.recordAttempt({
        content_item_id: contentId,
        quiz_question_id: question.id,
        related_kp_id: question.related_kp_id,
        answer_index: index,
        time_spent_seconds: seconds
      });
      setSelectedIndex(index);
      setLastCorrect(attempt.is_correct);
      setCorrectIndex(attempt.correct_index);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không lưu được câu trả lời");
    } finally {
      setQuizSubmitting(false);
    }
  }

  function nextQuestion() {
    setSelectedIndex(null);
    setLastCorrect(null);
    setCorrectIndex(null);
    setActionError(null);
    setSeconds(0);
    setQuizIndex((value) => Math.min(value + 1, quizCount - 1));
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>Phiên học</Text>
      <Text style={styles.title}>{session.content.title ?? "Bài học"}</Text>

      <View style={styles.panel}>
        <StepLabel number="1" label="Tóm tắt" />
        <Text style={styles.body}>{session.content.summary}</Text>
      </View>

      <View style={styles.panel}>
        <StepLabel number="2" label="Ý chính" />
        {session.key_points.map((point) => (
          <View key={point.id} style={styles.keyPointRow}>
            <Text style={styles.keyPointIndex}>{point.importance}</Text>
            <Text style={styles.keyPointText}>{point.text}</Text>
          </View>
        ))}
      </View>

      {actionError && <ErrorBlock message={actionError} />}

      {session.flashcards.length === 0 && <EmptyBlock title="Chưa có flashcards" body="Bài học này chưa có dữ liệu flashcard để luyện tập." />}
      {flashcard && (
        <View style={styles.panel}>
          <View style={styles.rowBetween}>
            <StepLabel number="3" label="Flashcards" />
            <Text style={styles.itemMeta}>{flashIndex + 1}/{session.flashcards.length}</Text>
          </View>
          {lastFlashResult && (
            <Text style={lastFlashResult === "remembered" ? styles.correctText : styles.errorText}>
              Thẻ trước: {lastFlashResult === "remembered" ? "đã nhớ" : "chưa nhớ"}
            </Text>
          )}
          <Pressable onPress={() => setShowBack((value) => !value)} style={styles.flashcard}>
            <Text style={styles.flashcardText}>{showBack ? flashcard.back : flashcard.front}</Text>
            <Text style={styles.itemMeta}>Chạm để lật thẻ</Text>
          </Pressable>
          <View style={styles.buttonRow}>
            <Pressable disabled={flashSubmitting} onPress={() => recordFlashcard(false)} style={[styles.secondaryButtonWide, flashSubmitting && styles.disabledButton]}>
              <Text style={styles.secondaryButtonText}>Chưa nhớ</Text>
            </Pressable>
            <Pressable disabled={flashSubmitting} onPress={() => recordFlashcard(true)} style={[styles.primaryButtonFlex, flashSubmitting && styles.disabledButton]}>
              <Text style={styles.primaryButtonText}>{flashSubmitting ? "Đang lưu..." : "Nhớ"}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {session.quiz_questions.length === 0 && <EmptyBlock title="Chưa có quiz" body="Bài học này chưa có câu hỏi để làm kiểm tra." />}
      {question && (
        <View style={styles.panel}>
          <View style={styles.rowBetween}>
            <StepLabel number="4" label="Quiz" />
            <Text style={styles.itemMeta}>{seconds}s</Text>
          </View>
          <Text style={styles.question}>{quizIndex + 1}. {question.question}</Text>
          {question.options.map((option, index) => (
            <Pressable
              key={`${question.id}-${option}`}
              disabled={selectedIndex !== null || quizSubmitting}
              onPress={() => answer(index)}
              style={[
                styles.optionButton,
                (selectedIndex !== null || quizSubmitting) && styles.disabledOption,
                selectedIndex !== null && index === correctIndex && styles.correctOption,
                selectedIndex === index && lastCorrect === false && styles.wrongOption
              ]}
            >
              <Text style={styles.optionText}>{option}</Text>
              {selectedIndex !== null && index === correctIndex ? <Text style={styles.optionHint}>Đáp án đúng</Text> : null}
            </Pressable>
          ))}
          {quizSubmitting && <ActivityIndicator color="#087f5b" />}
          {selectedIndex !== null && (
            <View style={styles.feedback}>
              <Text style={lastCorrect ? styles.correctText : styles.errorText}>{lastCorrect ? "Đúng" : "Sai"}</Text>
              <Text style={styles.body}>{question.explanation}</Text>
              {quizIndex < session.quiz_questions.length - 1 ? (
                <Pressable onPress={nextQuestion} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Câu tiếp theo</Text>
                </Pressable>
              ) : (
                <Pressable onPress={openResult} style={styles.primaryButton}>
                  <Text style={styles.primaryButtonText}>Xem tổng kết</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function ResultScreen({ contentId, restart }: { contentId: string; restart: () => void }) {
  const [result, setResult] = useState<ResultSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getResult(contentId)
      .then(setResult)
      .catch((err) => setError(err instanceof Error ? err.message : "Không tải được tổng kết"));
  }, [contentId]);

  if (error) return <ErrorBlock message={error} />;
  if (!result) return <LoadingBlock label="Đang tính điểm" />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <StepLabel number="5" label="Tổng kết" />
      <Text style={styles.score}>{result.accuracy}%</Text>
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{result.correct_count}/{result.total_questions}</Text>
          <Text style={styles.itemMeta}>câu đúng</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{result.next_review_at ? new Date(result.next_review_at).toLocaleDateString() : "Chưa có"}</Text>
          <Text style={styles.itemMeta}>lịch ôn</Text>
        </View>
      </View>
      <View style={styles.panel}>
        <Text style={styles.sectionTitle}>Phần còn yếu</Text>
        {result.weak_key_points.length === 0 ? (
          <Text style={styles.body}>Chưa phát hiện key point yếu từ attempts sai.</Text>
        ) : result.weak_key_points.map((point) => (
          <View key={point.id} style={styles.keyPointRow}>
            <Text style={styles.keyPointIndex}>{point.wrong_count}</Text>
            <Text style={styles.keyPointText}>{point.text}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={restart} style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Học lại</Text>
      </Pressable>
    </ScrollView>
  );
}

function ReviewScreen({ openStudy }: { openStudy: (id: string) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.dueReviews()
      .then((response) => setItems(response.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Không tải được lịch ôn"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Cần ôn hôm nay</Text>
      {loading && <LoadingBlock label="Đang tải lịch ôn" />}
      {error && <ErrorBlock message={error} />}
      {!loading && !error && items.length === 0 && <EmptyBlock title="Không có bài tới hạn" body="Khi hoàn tất quiz, app sẽ tạo lịch ôn dựa trên điểm số." />}
      {items.map((item) => {
        const content = item.content_items;
        return (
          <Pressable key={item.id} onPress={() => content?.id && openStudy(content.id)} style={styles.listItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>{content?.title ?? "Bài ôn"}</Text>
              <Text style={styles.itemMeta}>Tới hạn: {new Date(item.next_review_at).toLocaleString()}</Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function StatusPill({ status }: { status: string }) {
  const label = status === "ready" ? "Sẵn sàng" : status === "failed" ? "Lỗi" : "Đang tạo";
  return (
    <View style={[styles.statusPill, status === "ready" ? styles.statusReady : status === "failed" ? styles.statusFailed : styles.statusProcessing]}>
      <Text style={styles.statusText}>{label}</Text>
    </View>
  );
}

function StepLabel({ number, label }: { number: string; label: string }) {
  return (
    <View style={styles.stepLabel}>
      <Text style={styles.stepNumber}>{number}</Text>
      <Text style={styles.sectionTitle}>{label}</Text>
    </View>
  );
}

function LoadingBlock({ label }: { label: string }) {
  return (
    <View style={styles.stateBlock}>
      <ActivityIndicator color="#087f5b" />
      <Text style={styles.body}>{label}</Text>
    </View>
  );
}

function ErrorBlock({ message }: { message: string }) {
  return (
    <View style={styles.errorBlock}>
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function EmptyBlock({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.stateBlock}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f7faf8"
  },
  shell: {
    flex: 1
  },
  topBar: {
    height: 68,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#dfe9e4",
    backgroundColor: "#f7faf8"
  },
  brandButton: {
    paddingVertical: 8
  },
  brand: {
    fontSize: 18,
    fontWeight: "800",
    color: "#10261d"
  },
  content: {
    padding: 18,
    gap: 16,
    paddingBottom: 48
  },
  heroPanel: {
    backgroundColor: "#e9f5ee",
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: "#cce5d8",
    gap: 12
  },
  panel: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: "#dfe9e4",
    gap: 12
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    color: "#087f5b",
    textTransform: "uppercase",
    letterSpacing: 0
  },
  title: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: "900",
    color: "#10261d"
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#10261d"
  },
  stepLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#087f5b",
    color: "#ffffff",
    fontWeight: "900",
    textAlign: "center",
    paddingTop: 4
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: "#52665d"
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: "#087f5b",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18
  },
  primaryButtonFlex: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: "#087f5b",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18
  },
  primaryButtonText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 15
  },
  secondaryButton: {
    minHeight: 40,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#b9d4c7",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    backgroundColor: "#ffffff"
  },
  secondaryButtonWide: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#b9d4c7",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: "#ffffff"
  },
  secondaryButtonText: {
    color: "#10261d",
    fontWeight: "800"
  },
  disabledButton: {
    opacity: 0.45
  },
  textButton: {
    padding: 8
  },
  textButtonLabel: {
    color: "#087f5b",
    fontWeight: "800"
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  listItem: {
    minHeight: 82,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dfe9e4",
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center"
  },
  itemTitle: {
    color: "#10261d",
    fontSize: 16,
    fontWeight: "800"
  },
  itemMeta: {
    color: "#6d7f76",
    fontSize: 13,
    lineHeight: 19
  },
  statusPill: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  statusReady: {
    backgroundColor: "#d8f5e6"
  },
  statusFailed: {
    backgroundColor: "#ffe3e3"
  },
  statusProcessing: {
    backgroundColor: "#fff4c2"
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#10261d"
  },
  textArea: {
    minHeight: 260,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#bfd8cc",
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
    color: "#10261d"
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10
  },
  stateBlock: {
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dfe9e4",
    padding: 18,
    gap: 10
  },
  errorBlock: {
    borderRadius: 14,
    backgroundColor: "#fff5f5",
    borderWidth: 1,
    borderColor: "#ffc9c9",
    padding: 14
  },
  errorText: {
    color: "#c92a2a",
    fontWeight: "700"
  },
  correctText: {
    color: "#087f5b",
    fontWeight: "800"
  },
  keyPointRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start"
  },
  keyPointIndex: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#e9f5ee",
    textAlign: "center",
    textAlignVertical: "center",
    color: "#087f5b",
    fontWeight: "900",
    paddingTop: 4
  },
  keyPointText: {
    flex: 1,
    color: "#263b32",
    fontSize: 15,
    lineHeight: 22
  },
  flashcard: {
    minHeight: 170,
    borderRadius: 14,
    backgroundColor: "#10261d",
    padding: 18,
    justifyContent: "space-between"
  },
  flashcardText: {
    color: "#ffffff",
    fontSize: 22,
    lineHeight: 29,
    fontWeight: "900"
  },
  question: {
    color: "#10261d",
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "800"
  },
  optionButton: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#d6e4dd",
    backgroundColor: "#ffffff",
    padding: 14,
    justifyContent: "center"
  },
  disabledOption: {
    opacity: 0.72
  },
  correctOption: {
    backgroundColor: "#d8f5e6",
    borderColor: "#087f5b"
  },
  wrongOption: {
    backgroundColor: "#fff5f5",
    borderColor: "#c92a2a"
  },
  optionText: {
    color: "#10261d",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700"
  },
  optionHint: {
    marginTop: 4,
    color: "#087f5b",
    fontSize: 12,
    fontWeight: "800"
  },
  feedback: {
    gap: 10
  },
  statsRow: {
    flexDirection: "row",
    gap: 10
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dfe9e4",
    backgroundColor: "#ffffff",
    padding: 14
  },
  statValue: {
    color: "#10261d",
    fontSize: 20,
    fontWeight: "900"
  },
  score: {
    fontSize: 64,
    lineHeight: 70,
    fontWeight: "900",
    color: "#087f5b"
  }
});
