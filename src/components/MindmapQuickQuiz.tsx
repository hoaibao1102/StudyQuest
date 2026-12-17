import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Target,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import type { Knowledge, Question } from "../types";
import { gradeAnswer, shuffle } from "../lib/quiz";
import { sound } from "../lib/sound";
import { translateQuestionPrompt } from "../lib/translate";
import {
  evaluateConceptQuiz,
  mergeRetryIntoRecord,
  PASS_THRESHOLD,
  pickNextPendingIndex,
  SPEED_DRILL_SECONDS,
  type ConceptQuizRecord,
} from "../lib/mindmap-quiz";

type QuizMode = "normal" | "retry_wrong" | "speed" | "summary";

interface SpeedSessionStats {
  total: number;
  correct: number;
  timedOut: number;
  avgSeconds: number;
  bestCombo: number;
}

export function MindmapQuickQuiz({
  concept,
  questions,
  doneIds,
  langMode,
  savedRecord,
  hasNextConcept,
  nextConceptTitle,
  hasNextChapter,
  nextChapterTitle,
  initialJumpIdx,
  onClearJumpIdx,
  onQuestionDone,
  onRecordUpdated,
  onGoNextConcept,
  onGoNextChapter,
  onReadTheory,
  onPracticeConcept,
}: {
  concept: Knowledge;
  questions: Question[];
  doneIds: Set<string>;
  langMode: "en" | "vi" | "bilingual";
  savedRecord?: ConceptQuizRecord;
  hasNextConcept: boolean;
  nextConceptTitle?: string;
  hasNextChapter: boolean;
  nextChapterTitle?: string;
  initialJumpIdx?: number | null;
  onClearJumpIdx?: () => void;
  onQuestionDone?: (id: string, correct: boolean, selectedIds?: string[]) => void;
  onRecordUpdated: (record: ConceptQuizRecord) => void;
  onGoNextConcept: () => void;
  onGoNextChapter?: () => void;
  onReadTheory: () => void;
  onPracticeConcept?: (conceptId: string) => void;
}) {
  const allQuestionIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const questionById = useMemo(
    () => new Map<string, Question>(questions.map((q) => [q.id, q])),
    [questions],
  );

  // If user revisited a concept that already has a completed evaluation (and didn't jump to a specific Exam Radar question), show Summary first!
  const [mode, setMode] = useState<QuizMode>(() => {
    if (initialJumpIdx != null && initialJumpIdx >= 0 && initialJumpIdx < questions.length) {
      return "normal";
    }
    return savedRecord ? "summary" : "normal";
  });

  const [pool, setPool] = useState<Question[]>(() => questions);
  const [idx, setIdx] = useState<number>(() =>
    initialJumpIdx != null && initialJumpIdx >= 0 && initialJumpIdx < questions.length
      ? initialJumpIdx
      : 0,
  );
  const [answers, setAnswers] = useState<Record<string, { selected: string[]; checked: boolean; correct: boolean; timedOut?: boolean }>>({});
  const [liveRecord, setLiveRecord] = useState<ConceptQuizRecord | undefined>(savedRecord);

  // Speed drill (10s/question) state
  const [timeLeftMs, setTimeLeftMs] = useState<number>(SPEED_DRILL_SECONDS * 1000);
  const [speedPaused, setSpeedPaused] = useState(false);
  const [speedCombo, setSpeedCombo] = useState(0);
  const [speedBestCombo, setSpeedBestCombo] = useState(0);
  const [speedResponseTimesMs, setSpeedResponseTimesMs] = useState<number[]>([]);
  const [lastSpeedStats, setLastSpeedStats] = useState<SpeedSessionStats | null>(null);

  const autoAdvanceTimerRef = useRef<number | null>(null);
  const questionStartRef = useRef<number>(Date.now());

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  // Respond if parent explicitly jumps to a specific question (e.g. Exam Radar click)
  useEffect(() => {
    if (initialJumpIdx != null && initialJumpIdx >= 0 && initialJumpIdx < questions.length) {
      clearAutoAdvance();
      setMode("normal");
      setPool(questions);
      setIdx(initialJumpIdx);
      onClearJumpIdx?.();
    }
  }, [initialJumpIdx, questions, clearAutoAdvance, onClearJumpIdx]);

  // Cleanup timers on unmount
  useEffect(() => () => clearAutoAdvance(), [clearAutoAdvance]);

  const activeQ = pool[idx];
  const curAns = activeQ ? answers[activeQ.id] : undefined;
  const selected = curAns?.selected ?? [];
  const checked = curAns?.checked ?? false;
  const isRight = curAns?.correct ?? false;
  const isTimedOut = curAns?.timedOut ?? false;

  const answeredBoolMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const q of pool) {
      const a = answers[q.id];
      if (a?.checked) map[q.id] = a.correct;
    }
    return map;
  }, [pool, answers]);

  const answeredCount = Object.keys(answeredBoolMap).length;
  const allPoolAnswered = pool.length > 0 && answeredCount >= pool.length;

  const finishActiveRun = useCallback(
    (finalAnswersMap: Record<string, boolean>, finalResponseTimes: number[], finalTimedOutCount: number, finalBestCombo: number) => {
      clearAutoAdvance();
      let nextRec: ConceptQuizRecord;
      if (mode === "retry_wrong") {
        nextRec = mergeRetryIntoRecord(concept.id, finalAnswersMap, allQuestionIds, liveRecord ?? savedRecord);
        setLastSpeedStats(null);
      } else {
        const isSpeed = mode === "speed";
        nextRec = evaluateConceptQuiz(concept.id, finalAnswersMap, allQuestionIds, {
          prev: liveRecord ?? savedRecord,
          isSpeedDrill: isSpeed,
        });
        if (isSpeed) {
          const avgMs =
            finalResponseTimes.length > 0
              ? finalResponseTimes.reduce((a, b) => a + b, 0) / finalResponseTimes.length
              : SPEED_DRILL_SECONDS * 1000;
          setLastSpeedStats({
            total: allQuestionIds.length,
            correct: nextRec.correct,
            timedOut: finalTimedOutCount,
            avgSeconds: +(avgMs / 1000).toFixed(1),
            bestCombo: finalBestCombo,
          });
        } else {
          setLastSpeedStats(null);
        }
      }
      setLiveRecord(nextRec);
      onRecordUpdated(nextRec);
      setMode("summary");
      if (nextRec.passed) sound.playVictory();
    },
    [allQuestionIds, clearAutoAdvance, concept.id, liveRecord, mode, onRecordUpdated, savedRecord],
  );

  const startFreshNormal = () => {
    clearAutoAdvance();
    sound.playClick();
    setPool(questions);
    setIdx(0);
    setAnswers({});
    setLastSpeedStats(null);
    setMode("normal");
  };

  const startRetryWrong = (wrongIds: string[]) => {
    const wrongQs = wrongIds
      .map((id) => questionById.get(id))
      .filter((q): q is Question => Boolean(q));
    if (wrongQs.length === 0) {
      startFreshNormal();
      return;
    }
    clearAutoAdvance();
    sound.playClick();
    setPool(wrongQs);
    setIdx(0);
    setAnswers({});
    setLastSpeedStats(null);
    setMode("retry_wrong");
  };

  const startSpeedDrill = () => {
    clearAutoAdvance();
    sound.playClick();
    setPool(shuffle([...questions]));
    setIdx(0);
    setAnswers({});
    setTimeLeftMs(SPEED_DRILL_SECONDS * 1000);
    setSpeedPaused(false);
    setSpeedCombo(0);
    setSpeedBestCombo(0);
    setSpeedResponseTimesMs([]);
    setLastSpeedStats(null);
    questionStartRef.current = Date.now();
    setMode("speed");
  };

  const advanceToNextOrSummary = useCallback(
    (
      overrideMap?: Record<string, boolean>,
      overrideTimes?: number[],
      overrideTimedOutCount?: number,
      overrideBestCombo?: number,
    ) => {
      clearAutoAdvance();
      const map = overrideMap ?? answeredBoolMap;
      const nextIdx = pickNextPendingIndex(
        pool.map((q) => q.id),
        map,
        idx,
      );
      if (nextIdx === -1) {
        const timedOutTotal =
          overrideTimedOutCount ??
          Object.values(answers).filter((a) => a.checked && a.timedOut).length;
        finishActiveRun(
          map,
          overrideTimes ?? speedResponseTimesMs,
          timedOutTotal,
          overrideBestCombo ?? speedBestCombo,
        );
      } else {
        setIdx(nextIdx);
        if (mode === "speed") {
          setTimeLeftMs(SPEED_DRILL_SECONDS * 1000);
          questionStartRef.current = Date.now();
        }
      }
    },
    [
      answeredBoolMap,
      answers,
      clearAutoAdvance,
      finishActiveRun,
      idx,
      mode,
      pool,
      speedBestCombo,
      speedResponseTimesMs,
    ],
  );

  const gradeAndCommit = useCallback(
    (q: Question, chosenIds: string[], timedOut = false) => {
      const ok = !timedOut && gradeAnswer(chosenIds, q.correctAnswerIds);
      const elapsedMs = Math.min(SPEED_DRILL_SECONDS * 1000, Math.max(200, Date.now() - questionStartRef.current));

      const nextAnswers = {
        ...answers,
        [q.id]: { selected: chosenIds, checked: true, correct: ok, timedOut },
      };
      setAnswers(nextAnswers);
      onQuestionDone?.(q.id, ok, chosenIds);

      const nextBoolMap: Record<string, boolean> = {};
      let timedOutCount = 0;
      for (const item of pool) {
        const a = nextAnswers[item.id];
        if (a?.checked) {
          nextBoolMap[item.id] = a.correct;
          if (a.timedOut) timedOutCount += 1;
        }
      }

      if (mode === "speed") {
        const nextTimes = [...speedResponseTimesMs, timedOut ? SPEED_DRILL_SECONDS * 1000 : elapsedMs];
        setSpeedResponseTimesMs(nextTimes);
        const nextCombo = ok ? speedCombo + 1 : 0;
        const nextBest = Math.max(speedBestCombo, nextCombo);
        setSpeedCombo(nextCombo);
        setSpeedBestCombo(nextBest);

        if (ok) {
          sound.playCorrect(Math.max(1, nextCombo));
          // Auto-advance swiftly after 850ms on correct answer for crisp speed-recall flow!
          clearAutoAdvance();
          autoAdvanceTimerRef.current = window.setTimeout(() => {
            advanceToNextOrSummary(nextBoolMap, nextTimes, timedOutCount, nextBest);
          }, 850);
        } else {
          sound.playWrong();
        }
      } else {
        if (ok) sound.playCorrect(1);
        else sound.playWrong();
      }
    },
    [
      advanceToNextOrSummary,
      answers,
      clearAutoAdvance,
      mode,
      onQuestionDone,
      pool,
      speedBestCombo,
      speedCombo,
      speedResponseTimesMs,
    ],
  );

  // Live 10-second countdown timer for Speed Drill
  useEffect(() => {
    if (mode !== "speed" || speedPaused || !activeQ || checked) return;

    const tick = window.setInterval(() => {
      setTimeLeftMs((prev) => {
        const next = prev - 100;
        if (next <= 0) {
          window.clearInterval(tick);
          return 0;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(tick);
  }, [mode, speedPaused, activeQ, checked]);

  // Trigger timeout grading when timer hits 0
  useEffect(() => {
    if (mode === "speed" && !speedPaused && activeQ && !checked && timeLeftMs <= 0) {
      gradeAndCommit(activeQ, selected, true);
    }
  }, [mode, speedPaused, activeQ, checked, timeLeftMs, gradeAndCommit, selected]);

  const handleToggleOption = (optId: string) => {
    if (!activeQ || checked) return;

    if (mode === "speed") {
      // Speed Drill: 1-tap instant grading on single-choice!
      if (activeQ.type === "single") {
        gradeAndCommit(activeQ, [optId], false);
        return;
      }
      // Multiple choice in speed drill: toggle and auto-grade once requiredAnswers reached
      sound.playClick();
      const nextSel = selected.includes(optId)
        ? selected.filter((x) => x !== optId)
        : [...selected, optId];
      const req = activeQ.requiredAnswers || 2;
      if (nextSel.length >= req) {
        gradeAndCommit(activeQ, nextSel, false);
      } else {
        setAnswers((prev) => ({
          ...prev,
          [activeQ.id]: { selected: nextSel, checked: false, correct: false },
        }));
      }
      return;
    }

    // Normal & Retry modes: select then confirm
    sound.playClick();
    const nextSel =
      activeQ.type === "single"
        ? [optId]
        : selected.includes(optId)
          ? selected.filter((x) => x !== optId)
          : [...selected, optId];
    setAnswers((prev) => ({
      ...prev,
      [activeQ.id]: { selected: nextSel, checked: false, correct: false },
    }));
  };

  // ======================== SUMMARY VIEW ========================
  if (mode === "summary" && liveRecord) {
    const wrongQuestions = liveRecord.wrongIds
      .map((id) => questionById.get(id))
      .filter((q): q is Question => Boolean(q));
    const passed = liveRecord.passed;

    return (
      <div className="mm-detail-scroll mm-miniquiz mm-mq-summary">
        <div className={`mm-mq-sum-hero ${passed ? "passed" : "needs-work"}`}>
          <div className="mm-mq-sum-ring">
            <b>{liveRecord.accuracy}%</b>
            <span>
              {liveRecord.correct}/{liveRecord.total} đúng
            </span>
          </div>

          <div className="mm-mq-sum-info">
            <div className={`mm-mq-verdict-pill ${passed ? "passed" : "needs-work"}`}>
              {passed ? (
                <>
                  <Trophy size={13} /> ĐẠT CHUẨN ≥ {PASS_THRESHOLD}% • ĐÃ THUỘC
                </>
              ) : (
                <>
                  <ShieldAlert size={13} /> CHƯA ĐẠT {PASS_THRESHOLD}% • CÒN {wrongQuestions.length} CÂU SAI
                </>
              )}
            </div>
            <h5>
              {passed
                ? "Bạn đã chinh phục xong nhánh kiến thức này!"
                : `Cần đúng từ ${PASS_THRESHOLD}% trở lên để chốt hoàn thành nhánh.`}
            </h5>
            <p>
              {passed
                ? "Bạn có thể chuyển ngay sang nhánh tiếp theo, hoặc bật chế độ Phản xạ nhanh 10s/câu để khắc sâu đáp án vào trí nhớ dài hạn."
                : "Hãy bấm làm lại đúng các câu sai bên dưới — sửa đúng hết sẽ tự nâng lên 100% Đạt chuẩn mà không cần làm lại từ đầu!"}
            </p>
          </div>
        </div>

        {/* Speed Drill stats banner if user just finished a 10s Speed Drill */}
        {lastSpeedStats && (
          <div className="mm-mq-speed-report">
            <div className="mm-mq-sr-title">
              <Zap size={13} /> KẾT QUẢ PHẢN XẠ NHANH ({SPEED_DRILL_SECONDS}s/CÂU)
            </div>
            <div className="mm-mq-sr-grid">
              <div className="mm-mq-sr-stat">
                <b>{lastSpeedStats.avgSeconds}s</b>
                <span>TB / câu</span>
              </div>
              <div className="mm-mq-sr-stat">
                <b>{lastSpeedStats.timedOut}</b>
                <span>Hết giờ</span>
              </div>
              <div className="mm-mq-sr-stat">
                <b>x{lastSpeedStats.bestCombo}</b>
                <span>Combo tối đa</span>
              </div>
            </div>
          </div>
        )}

        {/* Best records row */}
        <div className="mm-mq-best-strip">
          <span>
            <ShieldCheck size={12} /> Cao nhất: <b>{liveRecord.bestAccuracy}%</b>
          </span>
          {liveRecord.bestSpeedScore !== undefined && (
            <span className="speed-best">
              <Zap size={12} /> Phản xạ 10s tốt nhất: <b>{liveRecord.bestSpeedScore}%</b>
            </span>
          )}
        </div>

        {/* Primary Action Stack */}
        <div className="mm-mq-sum-actions">
          {passed && hasNextConcept && (
            <button
              type="button"
              className="btn primary mm-mq-next-branch-btn"
              onClick={() => {
                sound.playClick();
                onGoNextConcept();
              }}
            >
              <span>
                Sang nhánh tiếp theo{nextConceptTitle ? `: ${nextConceptTitle.slice(0, 26)}${nextConceptTitle.length > 26 ? "…" : ""}` : ""}
              </span>
              <ArrowRight size={15} />
            </button>
          )}

          {passed && !hasNextConcept && hasNextChapter && onGoNextChapter && (
            <button
              type="button"
              className="btn primary mm-mq-next-branch-btn"
              onClick={() => {
                sound.playClick();
                onGoNextChapter();
              }}
            >
              <span>
                Xong chương này! Sang {nextChapterTitle ? nextChapterTitle.slice(0, 26) : "chương tiếp theo"}
              </span>
              <ArrowRight size={15} />
            </button>
          )}

          {wrongQuestions.length > 0 && (
            <button
              type="button"
              className="btn primary mm-mq-retry-wrong-btn"
              onClick={() => startRetryWrong(liveRecord.wrongIds)}
            >
              <RotateCcw size={14} /> Làm lại ngay {wrongQuestions.length} câu sai
            </button>
          )}

          <button
            type="button"
            className="mm-mq-speed-cta"
            onClick={startSpeedDrill}
          >
            <Zap size={15} />
            <div className="mm-mq-speed-cta-text">
              <b>Phản xạ nhanh ({SPEED_DRILL_SECONDS}s/câu)</b>
              <span>Trộn ngẫu nhiên • 1 chạm chốt đáp án để in sâu vào đầu</span>
            </div>
          </button>

          <div className="mm-mq-sum-secondary-row">
            <button type="button" className="btn ghost mm-mq-sec-btn" onClick={startFreshNormal}>
              <RotateCcw size={13} /> Làm lại toàn bộ ({questions.length})
            </button>
            <button
              type="button"
              className="btn ghost mm-mq-sec-btn"
              onClick={() => {
                sound.playClick();
                onReadTheory();
              }}
            >
              <BookOpen size={13} /> Xem lại lý thuyết
            </button>
          </div>

          {!passed && hasNextConcept && (
            <button
              type="button"
              className="mm-mq-skip-branch-link"
              onClick={() => {
                sound.playClick();
                onGoNextConcept();
              }}
            >
              Vẫn chuyển sang nhánh tiếp theo <ChevronRight size={13} />
            </button>
          )}
        </div>

        {/* Missed questions quick peek */}
        {wrongQuestions.length > 0 && (
          <div className="mm-mq-missed-peek">
            <div className="mm-mq-mp-label">
              <ShieldAlert size={12} /> CÂU CẦN KHẮC PHỤC ({wrongQuestions.length})
            </div>
            <div className="mm-mq-mp-list">
              {wrongQuestions.map((wq) => {
                const ansText = wq.correctAnswerIds
                  .map((id) => {
                    const o = wq.options.find((opt) => opt.id === id);
                    return o ? `${o.id}. ${o.text}` : id;
                  })
                  .join(" | ");
                return (
                  <div key={wq.id} className="mm-mq-mp-item">
                    <p className="mm-mq-mp-q">{wq.question}</p>
                    <span className="mm-mq-mp-ans">
                      <CheckCircle2 size={12} /> {ansText}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ======================== ACTIVE QUIZ VIEW (NORMAL / RETRY / SPEED) ========================
  if (!activeQ) return null;

  const translatedQ = translateQuestionPrompt(activeQ.question);
  const hasQVi = translatedQ.trim().toLowerCase() !== activeQ.question.trim().toLowerCase();
  const isDoneBefore = doneIds.has(activeQ.id);
  const secondsLeft = Math.max(0, timeLeftMs / 1000);
  const timerPct = Math.max(0, Math.min(100, (timeLeftMs / (SPEED_DRILL_SECONDS * 1000)) * 100));
  const timerUrgency = secondsLeft <= 2.5 ? "danger" : secondsLeft <= 4.5 ? "warn" : "safe";

  return (
    <div className="mm-detail-scroll mm-miniquiz">
      {/* Mode Bar: Normal / Retry / Speed Drill Switcher */}
      <div className="mm-mq-mode-strip">
        {mode === "speed" ? (
          <div className="mm-mq-speed-hud">
            <span className="mm-mq-speed-pill">
              <Zap size={12} /> PHẢN XẠ {SPEED_DRILL_SECONDS}s
            </span>
            {speedCombo >= 2 && (
              <span className="mm-mq-combo-pill">
                <Flame size={12} /> x{speedCombo}
              </span>
            )}
            <div className="mm-mq-speed-controls">
              <button
                type="button"
                className="mm-mq-mini-ctrl"
                onClick={() => {
                  sound.playClick();
                  setSpeedPaused((p) => !p);
                }}
                title={speedPaused ? "Tiếp tục đếm giờ" : "Tạm dừng đếm giờ"}
              >
                {speedPaused ? <Play size={12} /> : <Pause size={12} />}
              </button>
              <button
                type="button"
                className="mm-mq-mini-ctrl"
                onClick={() => {
                  clearAutoAdvance();
                  sound.playClick();
                  if (liveRecord) setMode("summary");
                  else startFreshNormal();
                }}
                title="Thoát chế độ phản xạ nhanh"
              >
                Thoát
              </button>
            </div>
          </div>
        ) : (
          <div className="mm-mq-normal-top">
            {mode === "retry_wrong" ? (
              <span className="mm-mq-retry-pill">
                <RotateCcw size={11} /> Sửa lỗi ({pool.length} câu)
              </span>
            ) : (
              <span className="mm-mq-goal-pill">
                <Target size={11} /> Mục tiêu ≥ {PASS_THRESHOLD}%
              </span>
            )}
            <div className="mm-mq-top-right-btns">
              {liveRecord && (
                <button
                  type="button"
                  className="mm-mq-mini-ctrl"
                  onClick={() => {
                    sound.playClick();
                    setMode("summary");
                  }}
                >
                  Kết quả ({liveRecord.accuracy}%)
                </button>
              )}
              <button
                type="button"
                className="mm-mq-speed-switch"
                onClick={startSpeedDrill}
                title="Chế độ đọc & làm nhanh 10 giây/câu để in sâu vào đầu"
              >
                <Zap size={12} /> Phản xạ {SPEED_DRILL_SECONDS}s
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live 10s Countdown Bar for Speed Drill */}
      {mode === "speed" && (
        <div className={`mm-mq-timer-wrap ${timerUrgency}`}>
          <div className="mm-mq-timer-bar">
            <div className="mm-mq-timer-fill" style={{ width: `${timerPct}%` }} />
          </div>
          <span className="mm-mq-timer-label">
            <Timer size={12} /> {speedPaused ? "Tạm dừng" : `${secondsLeft.toFixed(1)}s`}
          </span>
        </div>
      )}

      {/* Mini Progress Dots Strip — jump directly without endless wrapping */}
      <div className="mm-mq-dots" aria-label="Tiến độ các câu trong nhánh">
        {pool.map((pq, i) => {
          const a = answers[pq.id];
          const cls = a?.checked
            ? a.correct
              ? "ok"
              : "bad"
            : i === idx
              ? "cur"
              : "";
          return (
            <button
              key={pq.id}
              type="button"
              className={`mm-mq-dot ${cls} ${i === idx ? "active" : ""}`}
              title={`Câu ${i + 1}${a?.checked ? (a.correct ? " (Đúng)" : " (Sai)") : ""}`}
              onClick={() => {
                if (i === idx) return;
                clearAutoAdvance();
                sound.playClick();
                setIdx(i);
                if (mode === "speed") {
                  setTimeLeftMs(SPEED_DRILL_SECONDS * 1000);
                  questionStartRef.current = Date.now();
                }
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Question Meta Row */}
      <div className="mm-mq-meta">
        <span className="mm-mq-pill">
          <Target size={11} /> Câu {idx + 1}/{pool.length}
        </span>
        <span className="mm-mq-pill type">
          {activeQ.type === "multiple" ? `Chọn ${activeQ.requiredAnswers}` : "Chọn 1"}
        </span>
        {mode !== "speed" && isDoneBefore && (
          <span className="mm-mq-pill done">
            <CheckCircle2 size={11} /> Đã làm
          </span>
        )}
        {mode === "speed" && activeQ.type === "single" && !checked && (
          <span className="mm-mq-pill tap-hint">1 chạm chốt ngay</span>
        )}
        {pool.length > 1 && mode !== "speed" && (
          <div className="mm-mq-nav">
            <button
              type="button"
              className="mm-pop-step-btn"
              disabled={idx === 0}
              onClick={() => {
                sound.playClick();
                setIdx((i) => Math.max(0, i - 1));
              }}
              aria-label="Câu trước"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="mm-pop-step-btn"
              disabled={idx === pool.length - 1}
              onClick={() => {
                sound.playClick();
                setIdx((i) => Math.min(pool.length - 1, i + 1));
              }}
              aria-label="Câu sau"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="mm-mq-question">
        {langMode === "vi" && hasQVi ? translatedQ : activeQ.question}
      </div>
      {langMode === "bilingual" && hasQVi && <div className="mm-mq-vi">{translatedQ}</div>}

      <div className="mm-mq-options">
        {activeQ.options.map((opt) => {
          const sel = selected.includes(opt.id);
          const isAns = activeQ.correctAnswerIds.includes(opt.id);
          const ok = checked && isAns;
          const bad = checked && sel && !isAns;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={checked}
              className={`mm-mq-opt ${sel ? "selected" : ""} ${ok ? "correct" : ""} ${bad ? "wrong" : ""}`}
              onClick={() => handleToggleOption(opt.id)}
            >
              <span className="mm-mq-letter">{opt.id}</span>
              <span className="mm-mq-opt-text">{opt.text}</span>
            </button>
          );
        })}
      </div>

      {checked && (
        <div className={`mm-mq-feedback ${isRight ? "ok" : "bad"}`}>
          <div className="mm-mq-fb-head">
            {isRight ? (
              <>
                <CheckCircle2 size={15} /> Chính xác!
                {mode === "speed" && <em className="mm-mq-auto-note">Đang chuyển câu…</em>}
              </>
            ) : isTimedOut ? (
              <>
                <Timer size={15} /> Hết {SPEED_DRILL_SECONDS} giây! Đáp án đúng:{" "}
                {activeQ.correctAnswerIds.join(", ")}
              </>
            ) : (
              <>
                <ShieldAlert size={15} /> Chưa đúng — Đáp án: {activeQ.correctAnswerIds.join(", ")}
              </>
            )}
          </div>
          {activeQ.explanation && <p className="mm-mq-fb-exp">{activeQ.explanation}</p>}
          {activeQ.trap && (
            <p className="mm-mq-fb-trap">
              <AlertTriangle size={12} /> {activeQ.trap}
            </p>
          )}
        </div>
      )}

      <div className="mm-mq-actions">
        {!checked ? (
          mode === "speed" && activeQ.type === "single" ? (
            <button
              type="button"
              className="btn ghost mm-mq-submit"
              onClick={() => gradeAndCommit(activeQ, [], true)}
            >
              Bỏ qua &amp; xem đáp án ngay
            </button>
          ) : (
            <button
              type="button"
              className="btn primary mm-mq-submit"
              disabled={
                activeQ.type === "single"
                  ? selected.length !== 1
                  : selected.length !== (activeQ.requiredAnswers || 2)
              }
              onClick={() => gradeAndCommit(activeQ, selected, false)}
            >
              <CheckCircle2 size={14} /> Kiểm tra đáp án
            </button>
          )
        ) : (
          <button
            type="button"
            className="btn primary mm-mq-next"
            onClick={() => {
              sound.playClick();
              advanceToNextOrSummary();
            }}
          >
            {allPoolAnswered ? (
              <>
                <Trophy size={14} /> Xem tổng kết nhánh ({answeredCount}/{pool.length})
              </>
            ) : (
              <>
                Câu tiếp <ChevronRight size={14} />
              </>
            )}
          </button>
        )}
      </div>

      {onPracticeConcept && mode === "normal" && (
        <button
          type="button"
          className="mm-practice-full-btn subtle"
          onClick={() => {
            sound.playClick();
            onPracticeConcept(concept.id);
          }}
        >
          <Swords size={13} /> Mở Đấu trường toàn bộ ({questions.length} câu)
        </button>
      )}
    </div>
  );
}
