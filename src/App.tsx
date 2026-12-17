import { useCallback, useEffect, useMemo, useState } from "react";
import { Routes, Route, Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  HelpCircle,
  Home,
  Landmark,
  Languages,
  Layers,
  Lightbulb,
  Moon,
  Network,
  RotateCcw,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import type { Question, SubjectData, SubjectManifest } from "./types";
import { gradeAnswer, nextUnansweredIndex, pickQuestions } from "./lib/quiz";
import { loadStreak, recordDailyActivity } from "./lib/progress";
import {
  clearSubjectMistakes,
  loadAllMistakes,
  loadSubjectMistakes,
  recordAnswerOutcome,
  removeMistake,
  type MistakeEntry,
} from "./lib/mistakes";
import {
  applyTheme,
  loadLastStudySession,
  loadTheme,
  saveLastStudySession,
  type ThemeMode,
} from "./lib/theme";
import { sound } from "./lib/sound";
import { translateQuestionPrompt } from "./lib/translate";
import { ChapterMindmap } from "./components/ChapterMindmap";
import { MissedReviewPanel, MistakeNotebook, type MissedSessionItem } from "./components/MistakeNotebook";

const DATA = (p: string) => `${import.meta.env.BASE_URL}data/${p}`;

function useManifest() {
  const [d, setD] = useState<SubjectManifest[]>([]);
  useEffect(() => {
    fetch(DATA("manifest.json"))
      .then((r) => r.json())
      .then(setD);
  }, []);
  return d;
}

function useSubject(id?: string) {
  const [d, setD] = useState<SubjectData>();
  useEffect(() => {
    if (!id) {
      setD(undefined);
      return;
    }
    let active = true;
    setD(undefined);
    fetch(DATA(`${id}.json`))
      .then((r) => r.json())
      .then((data) => {
        if (active) setD(data);
      });
    return () => {
      active = false;
    };
  }, [id]);
  return d;
}

// LocalStorage helpers for done questions per subject
function getDoneKey(subjectId: string) {
  return `sq_free_done_${subjectId}`;
}
function loadDoneIds(subjectId: string): Set<string> {
  try {
    const raw = localStorage.getItem(getDoneKey(subjectId));
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {}
  return new Set();
}
function saveDoneIds(subjectId: string, ids: Set<string>) {
  try {
    localStorage.setItem(getDoneKey(subjectId), JSON.stringify([...ids]));
  } catch {}
}
function loadDoneStats(subjectId: string): { correct: number; total: number } {
  try {
    const raw = localStorage.getItem(`sq_free_stats_${subjectId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { correct: 0, total: 0 };
}
function saveDoneStats(subjectId: string, stats: { correct: number; total: number }) {
  try {
    localStorage.setItem(`sq_free_stats_${subjectId}`, JSON.stringify(stats));
  } catch {}
}

function countAllDoneAcrossSubjects(): number {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("sq_free_done_")) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) total += parsed.length;
        }
      }
    }
  } catch {}
  return total;
}

function countAllMistakesAcrossSubjects(): number {
  const all = loadAllMistakes();
  return Object.values(all).reduce((sum, map) => sum + Object.keys(map || {}).length, 0);
}

export function SubjectIcon({ name, size = 24, className }: { name?: string; size?: number; className?: string }) {
  switch (name) {
    case "ScrollText":
      return <ScrollText size={size} className={className} />;
    case "Landmark":
      return <Landmark size={size} className={className} />;
    case "Bot":
      return <Bot size={size} className={className} />;
    case "Smartphone":
      return <Smartphone size={size} className={className} />;
    case "Compass":
      return <Compass size={size} className={className} />;
    case "Layers":
      return <Layers size={size} className={className} />;
    case "Star":
      return <Star size={size} className={className} />;
    default:
      return <BookOpen size={size} className={className} />;
  }
}

function Shell({
  children,
  hudTick = 0,
}: {
  children: React.ReactNode;
  hudTick?: number;
}) {
  const [muted, setMuted] = useState(sound.isMuted());
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const streakInfo = useMemo(() => loadStreak(), [hudTick]);
  const totalDone = useMemo(() => countAllDoneAcrossSubjects(), [hudTick]);
  const totalMistakes = useMemo(() => countAllMistakesAcrossSubjects(), [hudTick]);

  const handleToggleSound = () => {
    const isNowMuted = sound.toggleMute();
    setMuted(isNowMuted);
  };

  const handleToggleTheme = () => {
    sound.playClick();
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
  };

  return (
    <div className="game-wrapper">
      <header className="game-hud-header">
        <Link to="/" onClick={() => sound.playClick()} className="brand">
          <div className="brand-crest">
            <Shield className="crest-shield" />
            <span className="brand-crest-text">SQ</span>
          </div>
          <div className="brand-title">
            <span className="brand-name">StudyQuest</span>
            <small className="brand-tagline">
              <Sparkles size={10} /> LUYỆN THI THÔNG MINH
            </small>
          </div>
        </Link>

        <nav className="game-hud-nav">
          <Link to="/" onClick={() => sound.playClick()} className="nav-item">
            <Home size={16} />
            <span>Trang chủ</span>
          </Link>

          <div className="hud-badge streak-badge" title="Chuỗi ngày học tập liên tục">
            <Flame size={15} className="pulse-flame" />
            <span>{streakInfo.streak > 0 ? `${streakInfo.streak} ngày` : "Khởi đầu"}</span>
          </div>

          <div className="hud-badge done-hud-badge" title="Tổng số câu hỏi đã luyện tập">
            <CheckCircle2 size={15} />
            <span>{totalDone.toLocaleString("vi")} câu</span>
          </div>

          {totalMistakes > 0 && (
            <div className="hud-badge mistake-hud-badge" title="Tổng số câu đang nằm trong Sổ lỗi sai">
              <ShieldAlert size={15} />
              <span>{totalMistakes} lỗi</span>
            </div>
          )}

          <button
            type="button"
            className="icon-toggle-btn theme-toggle"
            onClick={handleToggleTheme}
            title={theme === "light" ? "Chuyển sang giao diện Tối" : "Chuyển sang giao diện Sáng"}
            aria-label={theme === "light" ? "Chuyển sang giao diện Tối" : "Chuyển sang giao diện Sáng"}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            className={`icon-toggle-btn sound-toggle ${muted ? "muted" : "active"}`}
            onClick={handleToggleSound}
            title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
            aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </nav>
      </header>

      <main>{children}</main>

      <footer className="game-footer">
        <div className="footer-content">
          <p>
            StudyQuest • <ShieldCheck size={14} /> Sơ đồ tư duy • Phản xạ 10 giây • Học từ lỗi sai
          </p>
          <small>Thiết kế cho sự tập trung và hứng thú học mỗi ngày — đạt chuẩn ≥ 95% từng nhánh kiến thức</small>
        </div>
      </footer>
    </div>
  );
}

const TAB_LABELS: Record<StudyTab, string> = {
  mindmap: "Học theo Sơ đồ",
  practice: "Luyện đề",
  "chapter-drill": "Ôn toàn chương",
  mistakes: "Sổ lỗi sai",
};

function Dashboard() {
  const manifest = useManifest();
  const streakInfo = useMemo(() => loadStreak(), []);
  const allMistakes = useMemo(() => loadAllMistakes(), []);
  const lastSession = useMemo(() => loadLastStudySession(), []);
  const totalQuestions = manifest.reduce((a, s) => a + s.stats.clean, 0);
  const totalDone = useMemo(() => countAllDoneAcrossSubjects(), []);
  const totalMistakes = useMemo(
    () => Object.values(allMistakes).reduce((sum, map) => sum + Object.keys(map || {}).length, 0),
    [allMistakes],
  );

  const resumeSubject = useMemo(() => {
    if (!manifest.length) return null;
    if (lastSession) {
      const found = manifest.find((m) => m.id === lastSession.subjectId);
      if (found) return found;
    }
    return manifest[0];
  }, [manifest, lastSession]);

  const isResuming = Boolean(lastSession && resumeSubject && lastSession.subjectId === resumeSubject.id);
  const resumeDone = resumeSubject ? loadDoneIds(resumeSubject.id).size : 0;
  const resumePct =
    resumeSubject && resumeSubject.stats.clean > 0
      ? Math.min(100, Math.round((resumeDone / resumeSubject.stats.clean) * 100))
      : 0;
  const resumeMistakes = resumeSubject ? Object.keys(allMistakes[resumeSubject.id] || {}).length : 0;

  return (
    <Shell>
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow">
            <Sparkles size={14} /> HỌC NHANH • NHỚ SÂU • ÔN TRÚNG ĐỀ
          </div>
          <h1>
            Chọn môn là
            <br />
            <em>vào học ngay.</em>
          </h1>
          <p>
            Học lý thuyết trực quan bằng Sơ đồ tư duy, luyện phản xạ 10 giây/câu và tự động gom lỗi sai để sửa ngay
            không phải làm lại cả chương.
          </p>
          <div className="hero-actions">
            <a href="#subjects" onClick={() => sound.playClick()} className="btn primary glow-btn">
              <Network size={18} /> Khám phá {manifest.length || 7} môn học
            </a>
            <div className="hero-streak-pill">
              <Flame size={16} />{" "}
              <span>
                {streakInfo.streak > 0
                  ? `Streak ${streakInfo.streak} ngày liên tiếp`
                  : `${totalDone.toLocaleString("vi")} câu đã luyện`}
              </span>
            </div>
          </div>
        </div>

        {/* Continue Learning / Quick Start Card */}
        {resumeSubject && (
          <div
            className="continue-card"
            style={{ "--accent": resumeSubject.color } as React.CSSProperties}
          >
            <div className="continue-card-top">
              <span className="continue-eyebrow">
                <Clock size={13} /> {isResuming ? "TIẾP TỤC HỌC NGAY" : "BẮT ĐẦU NHANH"}
              </span>
              {resumeMistakes > 0 && (
                <span className="subject-mistake-chip">
                  <ShieldAlert size={11} /> {resumeMistakes} lỗi cần ôn
                </span>
              )}
            </div>

            <div className="continue-subject-row">
              <div className="continue-icon-box">
                <SubjectIcon name={resumeSubject.icon} size={26} />
              </div>
              <div className="continue-subject-info">
                <div className="continue-code">{resumeSubject.code}</div>
                <div className="continue-name">{resumeSubject.name}</div>
              </div>
            </div>

            <div className="continue-context-pill">
              <Zap size={13} />
              <span>
                {isResuming && lastSession
                  ? `${TAB_LABELS[lastSession.tab]}${lastSession.chapterTitle ? ` • ${lastSession.chapterTitle}` : ""}`
                  : `${resumeSubject.stats.chapters} chương • ${resumeSubject.stats.clean} câu hỏi chuẩn hóa`}
              </span>
            </div>

            <div className="continue-progress">
              <div className="continue-prog-head">
                <span>Tiến độ môn này</span>
                <b>
                  {resumeDone}/{resumeSubject.stats.clean} câu ({resumePct}%)
                </b>
              </div>
              <div className="subject-prog-track large">
                <div className="subject-prog-fill" style={{ width: `${resumePct}%` }} />
              </div>
            </div>

            <div className="continue-card-actions">
              <Link
                to={`/world/${resumeSubject.id}`}
                state={
                  isResuming && lastSession
                    ? { tab: lastSession.tab, chapterId: lastSession.chapterId }
                    : { tab: "mindmap" }
                }
                onClick={() => sound.playClick()}
                className="btn primary continue-cta-btn"
              >
                <span>{isResuming ? "Tiếp tục chỗ đang học" : `Bắt đầu học ${resumeSubject.code}`}</span>
                <ArrowRight size={17} />
              </Link>
              {totalMistakes > 0 && resumeMistakes > 0 && (
                <Link
                  to={`/world/${resumeSubject.id}`}
                  state={{ tab: "mistakes" }}
                  onClick={() => sound.playClick()}
                  className="btn ghost continue-mistakes-btn"
                >
                  <ShieldAlert size={15} /> Sửa ngay {resumeMistakes} lỗi
                </Link>
              )}
            </div>
          </div>
        )}
      </section>

      <section id="subjects" className="worlds-section">
        <div className="section-title">
          <div>
            <span className="section-tag">
              <Target size={14} /> DANH SÁCH MÔN HỌC
            </span>
            <h2>Chọn môn để bắt đầu học</h2>
          </div>
          <p className="section-stats-summary">
            <ShieldCheck size={15} /> {manifest.length} môn • {totalQuestions.toLocaleString("vi")} câu hỏi sạch
          </p>
        </div>

        <div className="world-grid">
          {manifest.map((s, i) => {
            const subDone = loadDoneIds(s.id).size;
            const subMistakes = Object.keys(allMistakes[s.id] || {}).length;
            const subPct = s.stats.clean > 0 ? Math.min(100, Math.round((subDone / s.stats.clean) * 100)) : 0;

            return (
              <Link
                className="world-card"
                style={{ "--accent": s.color } as React.CSSProperties}
                to={`/world/${s.id}`}
                onClick={() => sound.playClick()}
                key={s.id}
              >
                <div className="world-card-glow" />
                <div className="world-header-row">
                  <div className="world-icon-frame">
                    <SubjectIcon name={s.icon} size={28} />
                  </div>
                  <div className="world-card-top-badges">
                    {subMistakes > 0 && (
                      <span className="subject-mistake-chip">
                        <ShieldAlert size={11} /> {subMistakes} lỗi
                      </span>
                    )}
                    <div className="world-rank-tag">MÔN {String(i + 1).padStart(2, "0")}</div>
                  </div>
                </div>

                <h3>{s.code}</h3>
                <p className="world-desc">{s.name}</p>

                <div className="world-stats">
                  <span>
                    <ScrollText size={12} /> <b>{s.stats.chapters}</b> chương
                  </span>
                  <span>
                    <HelpCircle size={12} /> <b>{s.stats.clean}</b> câu
                  </span>
                  <span>
                    <Sparkles size={12} /> <b>{s.stats.concepts}</b> nhánh
                  </span>
                </div>

                <div className="subject-card-progress">
                  <div className="subject-prog-track">
                    <div className="subject-prog-fill" style={{ width: `${subPct}%` }} />
                  </div>
                  <span>
                    {subDone > 0 ? `Đã luyện ${subDone}/${s.stats.clean} câu (${subPct}%)` : "Chưa luyện câu nào"}
                  </span>
                </div>

                <div className="enter">
                  <span>Vào học ngay</span>
                  <ChevronRight size={16} />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="features">
        <article className="feature-card">
          <div className="feature-icon-frame">
            <Network size={24} />
          </div>
          <div className="feature-text">
            <b>Học theo Sơ đồ tư duy</b>
            <span>Lý thuyết trọng tâm, bẫy đề thi, đánh giá nhánh ≥ 95% và phản xạ 10 giây</span>
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-icon-frame">
            <Swords size={24} />
          </div>
          <div className="feature-text">
            <b>Luyện đề &amp; Ôn toàn chương</b>
            <span>Tùy chọn chương, độ khó, số câu hoặc cày trọn bộ câu hỏi từng chương</span>
          </div>
        </article>

        <article className="feature-card">
          <div className="feature-icon-frame">
            <RotateCcw size={24} />
          </div>
          <div className="feature-text">
            <b>Sổ lỗi sai thông minh</b>
            <span>Tự động gom câu sai từ mọi chế độ, làm lại ngay câu sai không cần ôn lại cả chương</span>
          </div>
        </article>
      </section>
    </Shell>
  );
}

function FreeQuizArena({
  questions,
  onFinish,
  onQuestionDone,
  doneIds,
  modeLabel = "LUYỆN ĐỀ",
}: {
  questions: Question[];
  onFinish: (score: number, results: { id: string; correct: boolean; selected: string[] }[]) => void;
  onQuestionDone?: (id: string, correct: boolean, selectedIds?: string[]) => void;
  /** Câu đã làm ở các lượt trước (để đánh dấu trên thanh chấm) */
  doneIds?: Set<string>;
  modeLabel?: string;
}) {
  const [idx, setIdx] = useState(0);
  // Lưu đáp án theo id câu hỏi → nhảy qua lại không mất bài làm
  const [answers, setAnswers] = useState<Record<string, { selected: string[]; checked: boolean }>>({});
  const [combo, setCombo] = useState(0);
  const [langMode, setLangMode] = useState<"en" | "vi" | "bilingual">("bilingual");

  const q = questions[idx];
  if (!q) return null;

  const cur = answers[q.id] ?? { selected: [], checked: false };
  const { selected, checked } = cur;
  const isRight = gradeAnswer(selected, q.correctAnswerIds);

  const results = questions
    .filter((x) => answers[x.id]?.checked)
    .map((x) => ({
      id: x.id,
      correct: gradeAnswer(answers[x.id].selected, x.correctAnswerIds),
      selected: answers[x.id].selected,
    }));
  const doneCount = results.length;
  const correctCount = results.filter((r) => r.correct).length;
  const accuracyPct = doneCount > 0 ? Math.round((correctCount / doneCount) * 100) : null;
  const answeredIds = new Set(results.map((r) => r.id));

  const toggle = (x: string) => {
    if (checked) return;
    sound.playClick();
    const nextSelected =
      q.type === "single" ? [x] : selected.includes(x) ? selected.filter((y) => y !== x) : [...selected, x];
    setAnswers((a) => ({ ...a, [q.id]: { selected: nextSelected, checked: false } }));
  };

  const jumpTo = (i: number) => {
    if (i === idx) return;
    sound.playClick();
    setIdx(i);
  };

  const handleConfirm = () => {
    setAnswers((a) => ({ ...a, [q.id]: { selected, checked: true } }));
    if (isRight) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      sound.playCorrect(nextCombo);
    } else {
      setCombo(0);
      sound.playWrong();
    }
    onQuestionDone?.(q.id, isRight, selected);
  };

  const next = () => {
    sound.playClick();
    // Ưu tiên câu chưa làm kế tiếp (quay vòng); hết câu chưa làm → chốt kết quả
    const i = nextUnansweredIndex(questions.map((x) => x.id), answeredIds, idx);
    if (i === -1) {
      sound.playVictory();
      onFinish(Math.round((correctCount / questions.length) * 100), results);
    } else {
      setIdx(i);
    }
  };

  const translatedPrompt = translateQuestionPrompt(q.question);

  return (
    <section className="battle-arena">
      <div className="battle-hud-top">
        <div className="battle-mode-title">
          <Swords size={16} /> {modeLabel}
        </div>

        {combo >= 2 && (
          <div className="combo-counter pulse-combo">
            <Flame size={16} />
            <span>COMBO x{combo}</span>
          </div>
        )}

        <div className="battle-counter">
          <b>{idx + 1}</b> / {questions.length}
        </div>
      </div>

      {/* Progress dots bar — bấm vào để nhảy tới câu bất kỳ */}
      <div className="free-progress-dots-bar">
        {questions.map((question, i) => {
          const a = answers[question.id];
          const answeredBefore = doneIds?.has(question.id);
          let cls = "dot-pending";
          if (a?.checked) cls = gradeAnswer(a.selected, question.correctAnswerIds) ? "dot-correct" : "dot-wrong";
          else if (answeredBefore) cls = "dot-history";
          if (i === idx) cls = `${cls} dot-active`;
          const note = a?.checked ? " (vừa làm)" : answeredBefore ? " (đã làm trước đó)" : "";
          return (
            <button
              type="button"
              key={question.id}
              className={`progress-dot ${cls}`}
              title={`Câu ${i + 1}${note}`}
              aria-label={`Tới câu ${i + 1}`}
              onClick={() => jumpTo(i)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {doneCount > 0 && (
        <div className="free-accuracy-bar-row">
          <div className="free-accuracy-bar">
            <div
              className="free-accuracy-fill"
              style={{ width: `${(correctCount / questions.length) * 100}%` }}
            />
            <div
              className="free-accuracy-wrong-fill"
              style={{
                left: `${(correctCount / questions.length) * 100}%`,
                width: `${((doneCount - correctCount) / questions.length) * 100}%`,
              }}
            />
          </div>
          <div className="free-accuracy-labels">
            <span className="acc-correct-label">
              <CheckCircle2 size={13} /> {correctCount} đúng
            </span>
            <span className="acc-pct-label">{accuracyPct}% chính xác</span>
            <span className="acc-wrong-label">
              <X size={13} /> {doneCount - correctCount} sai
            </span>
          </div>
        </div>
      )}

      <div className="hp-bar-frame">
        <div className="hp-fill" style={{ width: `${(doneCount / questions.length) * 100}%` }} />
      </div>

      <div className="question-card">
        <div className="lang-switcher-row">
          <div className="question-meta-row" style={{ margin: 0 }}>
            <span className="difficulty-pill">
              <Target size={12} /> ĐỘ KHÓ {q.difficulty}
            </span>
            <span className="question-type-pill">
              {q.type === "multiple" ? `CHỌN ${q.requiredAnswers} ĐÁP ÁN` : "CHỌN 1 ĐÁP ÁN"}
            </span>
          </div>

          <div className="lang-switcher">
            <button
              className={`lang-btn ${langMode === "en" ? "active" : ""}`}
              onClick={() => {
                sound.playClick();
                setLangMode("en");
              }}
              title="Xem câu hỏi gốc Tiếng Anh"
            >
              EN
            </button>
            <button
              className={`lang-btn ${langMode === "vi" ? "active" : ""}`}
              onClick={() => {
                sound.playClick();
                setLangMode("vi");
              }}
              title="Dịch câu hỏi sang Tiếng Việt"
            >
              VI
            </button>
            <button
              className={`lang-btn ${langMode === "bilingual" ? "active" : ""}`}
              onClick={() => {
                sound.playClick();
                setLangMode("bilingual");
              }}
              title="Chế độ Song ngữ Anh - Việt"
            >
              <Languages size={13} /> Song ngữ
            </button>
          </div>
        </div>

        <div className="question-title-container">
          <h2 className="question-title">{langMode === "vi" ? translatedPrompt : q.question}</h2>

          {langMode === "bilingual" && translatedPrompt.trim().toLowerCase() !== q.question.trim().toLowerCase() && (
            <div className="bilingual-translation-box">
              <div className="bilingual-tag">
                <Languages size={12} /> BẢN DỊCH &amp; GIẢI NGHĨA TIẾNG VIỆT:
              </div>
              <p className="bilingual-text">{translatedPrompt}</p>
            </div>
          )}
        </div>

        <div className="options-grid">
          {q.options.map((o) => {
            const isSelected = selected.includes(o.id);
            const isAnswerCorrect = q.correctAnswerIds.includes(o.id);
            const showCorrect = checked && isAnswerCorrect;
            const showWrong = checked && isSelected && !isAnswerCorrect;

            return (
              <button
                onClick={() => toggle(o.id)}
                className={`option-btn ${isSelected ? "selected" : ""} ${showCorrect ? "correct" : ""} ${
                  showWrong ? "wrong" : ""
                }`}
                key={o.id}
                disabled={checked}
              >
                <div className="option-crest">
                  <span>{o.id}</span>
                </div>
                <span className="option-text">{o.text}</span>
                {showCorrect && <CheckCircle2 size={18} className="option-status-icon ok" />}
                {showWrong && <ShieldAlert size={18} className="option-status-icon bad" />}
              </button>
            );
          })}
        </div>

        {checked && (
          <div className={`answer-feedback-banner ${isRight ? "victory" : "defeat"}`}>
            <div className="feedback-header">
              {isRight ? (
                <>
                  <CheckCircle2 size={22} className="feedback-icon ok" />
                  <div>
                    <b>CHÍNH XÁC!</b>
                    <p>Đáp án đúng: {q.correctAnswerIds.join(", ")}</p>
                  </div>
                </>
              ) : (
                <>
                  <ShieldAlert size={22} className="feedback-icon bad" />
                  <div>
                    <b>CHƯA CHÍNH XÁC!</b>
                    <p>Đáp án đúng phải là: {q.correctAnswerIds.join(", ")}</p>
                  </div>
                </>
              )}
            </div>

            {q.explanation && (
              <div className="tactical-debrief">
                <div className="debrief-label">
                  <Lightbulb size={14} /> GIẢI THÍCH CHI TIẾT:
                </div>
                <p>{q.explanation}</p>
              </div>
            )}
          </div>
        )}

        <div className="action-row quiz-nav-row">
          <div className="quiz-nav-group">
            <button
              className="btn ghost"
              disabled={idx === 0}
              title="Câu trước"
              onClick={() => jumpTo(idx - 1)}
            >
              <ChevronLeft size={16} /> Câu trước
            </button>
            <button
              className="btn ghost"
              disabled={idx === questions.length - 1}
              title="Câu sau"
              onClick={() => jumpTo(idx + 1)}
            >
              Câu sau <ChevronRight size={16} />
            </button>
          </div>

          {!checked ? (
            <button
              disabled={
                q.type === "single"
                  ? selected.length !== 1
                  : selected.length !== (q.requiredAnswers || 2)
              }
              className="btn primary"
              onClick={handleConfirm}
            >
              <CheckCircle2 size={18} /> Xác nhận đáp án
            </button>
          ) : (
            <button className="btn primary" onClick={next}>
              {doneCount === questions.length ? (
                <>
                  <Trophy size={18} /> Xem kết quả lượt luyện
                </>
              ) : (
                <>
                  Câu kế tiếp <ChevronRight size={18} />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

const DIFFICULTY_MAP: Record<string, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
  "1": 1,
  "2": 2,
  "3": 3,
};

function normalizeDifficultyValue(v: string): string {
  if (v === "easy") return "1";
  if (v === "medium") return "2";
  if (v === "hard") return "3";
  return v;
}

type StudyTab = "mindmap" | "practice" | "chapter-drill" | "mistakes";

function StudyWorkspace({
  data,
  activeTab,
  initialChapterId,
  onChapterChange,
  onTabChange,
  onStatsChange,
}: {
  data: SubjectData;
  activeTab: StudyTab;
  initialChapterId?: string;
  onChapterChange?: (chapterId: string, chapterTitle: string) => void;
  onTabChange: (tab: StudyTab) => void;
  onStatsChange: (stats: { doneCount: number; mistakeCount: number }) => void;
}) {
  const [practiceConfig, setPracticeConfig] = useState<{
    chapterId: string;
    count: number | null;
    difficulty: string;
    random: boolean;
    includeDone: boolean;
  }>(() => {
    const base = { chapterId: "all", count: 30, difficulty: "all", random: true, includeDone: false };
    try {
      const raw = localStorage.getItem(`sq_free_cfg_${data.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.difficulty === "string") {
          parsed.difficulty = normalizeDifficultyValue(parsed.difficulty);
        }
        return { ...base, ...parsed };
      }
    } catch {}
    return base;
  });
  const setCfg = (patch: Partial<typeof practiceConfig>) =>
    setPracticeConfig((c) => {
      const next = { ...c, ...patch };
      try {
        localStorage.setItem(`sq_free_cfg_${data.id}`, JSON.stringify(next));
      } catch {}
      return next;
    });

  // Luyện đề session
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceScore, setPracticeScore] = useState<number | null>(null);
  const [practiceMissed, setPracticeMissed] = useState<MissedSessionItem[]>([]);
  const [sessionQuestions, setSessionQuestions] = useState<Question[]>([]);
  const [round, setRound] = useState(0);

  // Ôn toàn chương session
  const [isChapterDrilling, setIsChapterDrilling] = useState(false);
  const [chapterDrillId, setChapterDrillId] = useState<string | null>(null);
  const [chapterDrillScore, setChapterDrillScore] = useState<number | null>(null);
  const [chapterDrillMissed, setChapterDrillMissed] = useState<MissedSessionItem[]>([]);
  const [chapterDrillRound, setChapterDrillRound] = useState(0);

  // Luyện lại câu sai (từ Sổ lỗi sai hoặc nút Làm lại ngay N câu sai)
  const [mistakeDrill, setMistakeDrill] = useState<{
    label: string;
    questions: Question[];
    score: number | null;
    missed: MissedSessionItem[];
    fixedCount: number;
    round: number;
  } | null>(null);

  const [mistakes, setMistakes] = useState<MistakeEntry[]>(() => loadSubjectMistakes(data.id));
  const [doneIds, setDoneIds] = useState<Set<string>>(() => loadDoneIds(data.id));
  const [doneStats, setDoneStats] = useState<{ correct: number; total: number }>(
    () => loadDoneStats(data.id),
  );

  const questionById = useMemo(
    () => new Map<string, Question>(data.questions.map((q) => [q.id, q])),
    [data.questions],
  );

  const cleanQuestions = useMemo(
    () => data.questions.filter((q) => q.qualityStatus === "clean"),
    [data.questions],
  );

  useEffect(() => {
    onStatsChange({ doneCount: doneIds.size, mistakeCount: mistakes.length });
  }, [doneIds.size, mistakes.length, onStatsChange]);

  const toMissedItems = (results: { id: string; correct: boolean; selected: string[] }[]): MissedSessionItem[] =>
    results
      .filter((r) => !r.correct)
      .map((r) => {
        const question = questionById.get(r.id);
        return question ? { question, selectedIds: r.selected } : null;
      })
      .filter((item): item is MissedSessionItem => item !== null);

  const startMistakeDrill = (questions: Question[], label: string) => {
    if (questions.length === 0) return;
    setIsPracticing(false);
    setIsChapterDrilling(false);
    setMistakeDrill((prev) => ({
      label,
      questions,
      score: null,
      missed: [],
      fixedCount: 0,
      round: (prev?.round ?? 0) + 1,
    }));
  };

  const practiceQuestions = useMemo(() => {
    let pool = practiceConfig.includeDone ? cleanQuestions : cleanQuestions.filter((q) => !doneIds.has(q.id));
    if (practiceConfig.chapterId !== "all") {
      pool = pool.filter((q) => q.chapterId === practiceConfig.chapterId);
    }
    if (practiceConfig.difficulty !== "all") {
      const targetDiff = DIFFICULTY_MAP[practiceConfig.difficulty] ?? Number(practiceConfig.difficulty);
      if (!Number.isNaN(targetDiff)) {
        pool = pool.filter((q) => q.difficulty === targetDiff);
      }
    }
    return pickQuestions(pool, practiceConfig.count, practiceConfig.random);
  }, [cleanQuestions, practiceConfig, doneIds]);

  const handleQuestionDone = (id: string, correct: boolean, selectedIds: string[] = []) => {
    recordDailyActivity();
    const q = questionById.get(id);
    if (q) {
      const updatedMistakes = recordAnswerOutcome(data.id, q, selectedIds, correct);
      setMistakes(updatedMistakes);
    }
    if (doneIds.has(id)) {
      return;
    }
    const newDone = new Set(doneIds).add(id);
    const newStats = { correct: doneStats.correct + (correct ? 1 : 0), total: doneStats.total + 1 };
    setDoneIds(newDone);
    setDoneStats(newStats);
    saveDoneIds(data.id, newDone);
    saveDoneStats(data.id, newStats);
  };

  const resetHistory = () => {
    sound.playClick();
    const empty = new Set<string>();
    const emptyStats = { correct: 0, total: 0 };
    setDoneIds(empty);
    setDoneStats(emptyStats);
    saveDoneIds(data.id, empty);
    saveDoneStats(data.id, emptyStats);
  };

  const scopedQuestions = useMemo(() => {
    if (practiceConfig.chapterId === "all") return cleanQuestions;
    return cleanQuestions.filter((q) => q.chapterId === practiceConfig.chapterId);
  }, [cleanQuestions, practiceConfig.chapterId]);

  const totalQ = scopedQuestions.length;
  const doneCount = scopedQuestions.filter((q) => doneIds.has(q.id)).length;
  const doneAccuracy = doneStats.total > 0 ? Math.round((doneStats.correct / doneStats.total) * 100) : null;
  const remainingCount = totalQ - doneCount;

  const chapterDrillQuestions = useMemo(() => {
    if (!chapterDrillId) return [];
    return pickQuestions(cleanQuestions.filter((q) => q.chapterId === chapterDrillId), null, practiceConfig.random);
  }, [cleanQuestions, chapterDrillId, practiceConfig.random]);

  if (mistakeDrill) {
    return (
      <div className="free-practice-session">
        <div className="free-practice-header">
          <button
            className="btn ghost back-to-free-btn"
            onClick={() => {
              sound.playClick();
              setMistakeDrill(null);
            }}
          >
            <ChevronLeft size={16} /> Quay lại Sổ lỗi sai
          </button>
          <span className="free-practice-badge mistake-drill-badge">
            <RotateCcw size={14} /> {mistakeDrill.label}
          </span>
        </div>

        {mistakeDrill.score !== null ? (
          <div className="free-practice-result-card">
            <Trophy size={48} className="result-trophy-icon" />
            <h2>
              {mistakeDrill.missed.length === 0
                ? "Sạch bóng lỗi sai!"
                : "Hoàn thành lượt sửa lỗi!"}
            </h2>
            <div className="free-result-score">
              <span>Độ chính xác:</span>
              <b>{mistakeDrill.score}%</b>
            </div>
            <p>
              Bạn đã gỡ được <b>{mistakeDrill.fixedCount}/{mistakeDrill.questions.length} câu</b> khỏi Sổ lỗi sai.
              {mistakeDrill.missed.length === 0
                ? " Toàn bộ câu sai trong lượt này đã được xử lý gọn!"
                : ` Còn ${mistakeDrill.missed.length} câu chưa chắc chắn — bạn có thể làm lại ngay bên dưới.`}
            </p>

            <MissedReviewPanel
              missed={mistakeDrill.missed}
              knowledge={data.knowledge}
              title="Những câu vẫn còn nhầm"
              onRetryMistakes={(qs) => startMistakeDrill(qs, `LÀM LẠI ${qs.length} CÂU CÒN SAI`)}
            />

            <div className="result-actions" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                className="btn primary"
                onClick={() => {
                  sound.playClick();
                  setMistakeDrill(null);
                  onTabChange("mistakes");
                }}
              >
                <ShieldCheck size={16} /> Về Sổ lỗi sai ({mistakes.length} câu còn lại)
              </button>
            </div>
          </div>
        ) : (
          <FreeQuizArena
            key={`mistake-${mistakeDrill.round}`}
            modeLabel={mistakeDrill.label}
            questions={mistakeDrill.questions}
            onFinish={(score, results) => {
              const stillMissed = toMissedItems(results);
              const fixedCount = results.filter((r) => r.correct).length;
              setMistakeDrill((prev) =>
                prev ? { ...prev, score, missed: stillMissed, fixedCount } : null,
              );
            }}
            onQuestionDone={handleQuestionDone}
            doneIds={doneIds}
          />
        )}
      </div>
    );
  }

  if (isChapterDrilling) {
    const drillChapter = data.chapters.find((ch) => ch.id === chapterDrillId);
    return (
      <div className="free-practice-session">
        <div className="free-practice-header">
          <button
            className="btn ghost back-to-free-btn"
            onClick={() => {
              sound.playClick();
              setIsChapterDrilling(false);
              setChapterDrillScore(null);
              setChapterDrillMissed([]);
            }}
          >
            <ChevronLeft size={16} /> Thoát Ôn chương
          </button>
          <span className="free-practice-badge chapter-drill-badge">
            <BookOpen size={14} /> ÔN TOÀN CHƯƠNG: {drillChapter?.title ?? chapterDrillId}
          </span>
        </div>

        {chapterDrillScore !== null ? (
          <div className="free-practice-result-card">
            <Trophy size={48} className="result-trophy-icon" />
            <h2>Hoàn thành Ôn toàn chương!</h2>
            <div className="free-result-score">
              <span>Độ chính xác:</span>
              <b>{chapterDrillScore}%</b>
            </div>
            <p>
              Bạn đã làm xong <b>{chapterDrillQuestions.length} câu</b> của chương{" "}
              <b>{drillChapter?.title ?? chapterDrillId}</b>.
            </p>
            <div className="chapter-drill-verdict">
              {chapterDrillScore >= 90 ? (
                <><ShieldCheck size={18} /> Xuất sắc! Bạn đã nắm chắc chương này.</>
              ) : chapterDrillScore >= 70 ? (
                <><Lightbulb size={18} /> Khá tốt! Hãy làm lại các câu sai bên dưới để đạt 100%.</>
              ) : (
                <><ShieldAlert size={18} /> Cần củng cố thêm! Xem lại Sơ đồ tư duy và làm lại các câu sai.</>
              )}
            </div>

            <MissedReviewPanel
              missed={chapterDrillMissed}
              knowledge={data.knowledge}
              title="Các câu sai trong chương này"
              onRetryMistakes={(qs) =>
                startMistakeDrill(qs, `LÀM LẠI ${qs.length} CÂU SAI: ${drillChapter?.title ?? chapterDrillId}`)
              }
            />

            <div className="result-actions" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                className="btn primary"
                onClick={() => {
                  sound.playClick();
                  setChapterDrillRound((r) => r + 1);
                  setChapterDrillScore(null);
                  setChapterDrillMissed([]);
                }}
              >
                <RotateCcw size={16} /> Ôn lại toàn bộ chương này
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  sound.playClick();
                  setIsChapterDrilling(false);
                  setChapterDrillScore(null);
                  setChapterDrillMissed([]);
                }}
              >
                Chọn chương khác
              </button>
            </div>
          </div>
        ) : (
          <FreeQuizArena
            key={`ch-${chapterDrillId}-${chapterDrillRound}`}
            modeLabel={`ÔN TOÀN CHƯƠNG: ${drillChapter?.title ?? chapterDrillId}`}
            questions={chapterDrillQuestions}
            onFinish={(score, results) => {
              setChapterDrillScore(score);
              setChapterDrillMissed(toMissedItems(results));
            }}
            onQuestionDone={handleQuestionDone}
            doneIds={doneIds}
          />
        )}
      </div>
    );
  }

  if (isPracticing) {
    return (
      <div className="free-practice-session">
        <div className="free-practice-header">
          <button
            className="btn ghost back-to-free-btn"
            onClick={() => {
              sound.playClick();
              setIsPracticing(false);
              setPracticeScore(null);
              setPracticeMissed([]);
            }}
          >
            <ChevronLeft size={16} /> Thoát Luyện đề
          </button>
          <span className="free-practice-badge">
            <Sparkles size={14} /> LUYỆN ĐỀ TỰ CHỌN
          </span>
        </div>

        {practiceScore !== null ? (
          <div className="free-practice-result-card">
            <Trophy size={48} className="result-trophy-icon" />
            <h2>Hoàn thành lượt luyện đề!</h2>
            <div className="free-result-score">
              <span>Độ chính xác:</span>
              <b>{practiceScore}%</b>
            </div>
            <p>
              Bạn đã hoàn thành lượt luyện đề gồm {sessionQuestions.length} câu hỏi.
            </p>
            <div className="done-progress-banner">
              <div className="done-prog-stat">
                <span className="done-prog-num">{doneCount}</span>
                <span className="done-prog-label">/ {totalQ} câu đã làm</span>
              </div>
              {doneAccuracy !== null && (
                <div className="done-prog-stat">
                  <span className="done-prog-num acc">{doneAccuracy}%</span>
                  <span className="done-prog-label">tỉ lệ đúng tổng thể</span>
                </div>
              )}
              <div className="done-prog-track">
                <div className="done-prog-fill" style={{ width: totalQ > 0 ? `${(doneCount / totalQ) * 100}%` : "0%" }} />
              </div>
            </div>

            <MissedReviewPanel
              missed={practiceMissed}
              knowledge={data.knowledge}
              title="Các câu sai trong lượt luyện này"
              onRetryMistakes={(qs) => startMistakeDrill(qs, `LÀM LẠI ${qs.length} CÂU SAI`)}
            />

            <div className="result-actions" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                className="btn primary"
                onClick={() => {
                  sound.playClick();
                  setSessionQuestions(practiceQuestions);
                  setRound((r) => r + 1);
                  setPracticeScore(null);
                  setPracticeMissed([]);
                  if (practiceQuestions.length === 0) setIsPracticing(false);
                }}
              >
                <RotateCcw size={16} /> Luyện tiếp lượt mới
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  sound.playClick();
                  setIsPracticing(false);
                  setPracticeScore(null);
                  setPracticeMissed([]);
                }}
              >
                Đổi bộ lọc đề
              </button>
            </div>
          </div>
        ) : (
          <FreeQuizArena
            key={round}
            modeLabel="LUYỆN ĐỀ"
            questions={sessionQuestions}
            onFinish={(score, results) => {
              setPracticeScore(score);
              setPracticeMissed(toMissedItems(results));
            }}
            onQuestionDone={handleQuestionDone}
            doneIds={doneIds}
          />
        )}
      </div>
    );
  }

  return (
    <section className="free-study-zone">
      <div className="free-study-subnav">
        <button
          className={`free-subnav-btn mindmap-tab ${activeTab === "mindmap" ? "active" : ""}`}
          onClick={() => {
            sound.playClick();
            onTabChange("mindmap");
          }}
        >
          <Network size={16} /> Học theo Sơ đồ ({data.chapters.length} Chương)
        </button>
        <button
          className={`free-subnav-btn ${activeTab === "practice" ? "active" : ""}`}
          onClick={() => {
            sound.playClick();
            onTabChange("practice");
          }}
        >
          <Swords size={16} /> Luyện đề ({data.stats.clean} Câu)
        </button>
        <button
          className={`free-subnav-btn chapter-drill-tab ${activeTab === "chapter-drill" ? "active" : ""}`}
          onClick={() => {
            sound.playClick();
            onTabChange("chapter-drill");
          }}
        >
          <ScrollText size={16} /> Ôn toàn chương ({data.chapters.length} Chương)
        </button>
        <button
          className={`free-subnav-btn mistakes-tab ${activeTab === "mistakes" ? "active" : ""}`}
          onClick={() => {
            sound.playClick();
            onTabChange("mistakes");
          }}
        >
          <ShieldAlert size={16} /> Sổ lỗi sai
          {mistakes.length > 0 && <span className="mistake-tab-badge">{mistakes.length}</span>}
        </button>
      </div>

      {activeTab === "mindmap" ? (
        <ChapterMindmap
          data={data}
          doneIds={doneIds}
          initialChapterId={initialChapterId}
          onChapterChange={onChapterChange}
          onQuestionDone={handleQuestionDone}
          onPracticeChapter={(chId) => {
            setChapterDrillId(chId);
            setChapterDrillScore(null);
            setChapterDrillMissed([]);
            setChapterDrillRound((r) => r + 1);
            setIsChapterDrilling(true);
            onTabChange("chapter-drill");
          }}
          onPracticeConcept={(conceptId) => {
            const qs = pickQuestions(
              cleanQuestions.filter((q) => q.conceptId === conceptId),
              null,
              practiceConfig.random,
            );
            if (qs.length === 0) return;
            setSessionQuestions(qs);
            setRound((r) => r + 1);
            setPracticeScore(null);
            setPracticeMissed([]);
            setIsPracticing(true);
            onTabChange("practice");
          }}
        />
      ) : activeTab === "practice" ? (
        <div className="free-practice-setup-card">
          <div className="practice-setup-header">
            <div className="setup-icon-circle">
              <Swords size={28} />
            </div>
            <div>
              <h3>Tùy Chọn Luyện Đề</h3>
              <p>Lọc theo chương, độ khó, số câu hỏi hoặc trộn đề tổng hợp toàn môn</p>
            </div>
          </div>

          <div className="done-progress-banner">
            <div className="done-prog-stat">
              <span className="done-prog-num">{doneCount}</span>
              <span className="done-prog-label">/ {totalQ} câu đã làm</span>
            </div>
            {doneAccuracy !== null && (
              <div className="done-prog-stat">
                <span className="done-prog-num acc">{doneAccuracy}%</span>
                <span className="done-prog-label">tỉ lệ đúng ({doneStats.correct}/{doneStats.total})</span>
              </div>
            )}
            <div className="done-prog-stat">
              <span className="done-prog-num remain">{remainingCount}</span>
              <span className="done-prog-label">câu chưa làm</span>
            </div>
            <div className="done-prog-track">
              <div
                className="done-prog-fill"
                style={{ width: totalQ > 0 ? `${(doneCount / totalQ) * 100}%` : "0%" }}
              />
            </div>
            {doneCount > 0 && (
              <button className="done-reset-btn" onClick={resetHistory} title="Xóa lịch sử để làm lại từ đầu">
                <RotateCcw size={13} /> Đặt lại lịch sử
              </button>
            )}
          </div>

          <div className="setup-fields-grid">
            <div className="setup-field">
              <label>Phạm vi chương kiến thức:</label>
              <select
                value={practiceConfig.chapterId}
                onChange={(e) => setCfg({ chapterId: e.target.value })}
              >
                <option value="all">Toàn bộ môn học ({data.stats.clean} câu hỏi)</option>
                {data.chapters.map((ch, idx) => (
                  <option key={ch.id} value={ch.id}>
                    Chương {idx + 1}: {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="setup-field">
              <label>Số lượng câu hỏi:</label>
              <div className="count-selector-btns">
                {([30, 60, null] as (number | null)[]).map((num) => (
                  <button
                    key={num ?? "all"}
                    className={`count-btn ${practiceConfig.count === num ? "active" : ""}`}
                    onClick={() => setCfg({ count: num })}
                  >
                    {num === null ? "Tất cả" : `${num} câu`}
                  </button>
                ))}
              </div>
            </div>

            <div className="setup-field">
              <label>Độ khó mục tiêu:</label>
              <select
                value={practiceConfig.difficulty}
                onChange={(e) => setCfg({ difficulty: e.target.value })}
              >
                <option value="all">Tất cả mức độ</option>
                <option value="1">Dễ (Easy)</option>
                <option value="2">Trung bình (Medium)</option>
                <option value="3">Nâng cao (Hard)</option>
              </select>
            </div>

            <div className="setup-field">
              <label>Thứ tự câu hỏi:</label>
              <div className="count-selector-btns">
                <button
                  className={`count-btn ${practiceConfig.random ? "active" : ""}`}
                  onClick={() => setCfg({ random: true })}
                >
                  Random (ngẫu nhiên)
                </button>
                <button
                  className={`count-btn ${!practiceConfig.random ? "active" : ""}`}
                  onClick={() => setCfg({ random: false })}
                >
                  Giữ thứ tự gốc
                </button>
              </div>
            </div>

            <div className="setup-field">
              <label>Câu hỏi trong lượt luyện:</label>
              <div className="count-selector-btns">
                <button
                  className={`count-btn ${!practiceConfig.includeDone ? "active" : ""}`}
                  onClick={() => setCfg({ includeDone: false })}
                >
                  Chỉ câu chưa làm ({remainingCount})
                </button>
                <button
                  className={`count-btn ${practiceConfig.includeDone ? "active" : ""}`}
                  onClick={() => setCfg({ includeDone: true })}
                >
                  Gồm cả câu đã làm ({totalQ})
                </button>
              </div>
            </div>
          </div>

          <div className="setup-footer">
            {practiceQuestions.length === 0 ? (
              <div className="no-questions-left">
                <Trophy size={22} />
                <span>Bạn đã làm hết tất cả câu hỏi trong bộ lọc này!</span>
                <button className="btn ghost" onClick={resetHistory}>
                  <RotateCcw size={15} /> Làm lại từ đầu
                </button>
              </div>
            ) : (
              <button
                className="btn primary start-free-btn"
                onClick={() => {
                  sound.playClick();
                  setSessionQuestions(practiceQuestions);
                  setRound((r) => r + 1);
                  setIsPracticing(true);
                  setPracticeScore(null);
                  setPracticeMissed([]);
                }}
              >
                <Swords size={18} /> Bắt đầu Luyện đề ({practiceQuestions.length} câu)
              </button>
            )}
          </div>
        </div>
      ) : activeTab === "chapter-drill" ? (
        <div className="chapter-drill-setup">
          <div className="chapter-drill-setup-header">
            <div className="setup-icon-circle">
              <ScrollText size={26} />
            </div>
            <div>
              <h3>Ôn Toàn Chương</h3>
              <p>Chọn một chương và làm <b>toàn bộ câu hỏi</b> của chương đó trong một lượt duy nhất</p>
            </div>
          </div>

          <div className="chapter-drill-grid">
            {data.chapters.map((ch, i) => {
              const chQ = cleanQuestions.filter((q) => q.chapterId === ch.id);
              const chDone = chQ.filter((q) => doneIds.has(q.id)).length;
              const chPct = chQ.length > 0 ? Math.round((chDone / chQ.length) * 100) : 0;
              return (
                <div
                  key={ch.id}
                  className={`chapter-drill-card ${chapterDrillId === ch.id ? "selected" : ""}`}
                  onClick={() => {
                    sound.playClick();
                    setChapterDrillId(ch.id);
                  }}
                >
                  <div className="cdc-top">
                    <span className="cdc-num">CH {String(i + 1).padStart(2, "0")}</span>
                    <span className="cdc-count">
                      <HelpCircle size={13} /> {chQ.length} câu
                    </span>
                  </div>
                  <div className="cdc-title">{ch.title}</div>
                  <div className="cdc-progress">
                    <div className="cdc-prog-track">
                      <div className="cdc-prog-fill" style={{ width: `${chPct}%` }} />
                    </div>
                    <span className="cdc-prog-label">{chDone}/{chQ.length} câu đã làm</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="chapter-drill-footer">
            {chapterDrillId ? (
              <button
                className="btn primary start-free-btn"
                onClick={() => {
                  sound.playClick();
                  setChapterDrillScore(null);
                  setChapterDrillMissed([]);
                  setChapterDrillRound((r) => r + 1);
                  setIsChapterDrilling(true);
                }}
              >
                <ScrollText size={18} /> Bắt đầu Ôn toàn chương ({chapterDrillQuestions.length} câu)
              </button>
            ) : (
              <p className="chapter-drill-hint">
                <Lightbulb size={15} /> Chọn một chương ở trên để bắt đầu ôn
              </p>
            )}
          </div>
        </div>
      ) : (
        <MistakeNotebook
          data={data}
          mistakes={mistakes}
          onStartDrill={startMistakeDrill}
          onRemoveMistake={(qId) => setMistakes(removeMistake(data.id, qId))}
          onClearMistakes={(chId) => setMistakes(clearSubjectMistakes(data.id, chId))}
        />
      )}
    </section>
  );
}

function SubjectPage() {
  const { id } = useParams();
  const location = useLocation();
  const navState = (location.state as { tab?: StudyTab; chapterId?: string } | null) || null;
  const data = useSubject(id);
  const [activeTab, setActiveTab] = useState<StudyTab>(() => navState?.tab || "mindmap");
  const [activeChapter, setActiveChapter] = useState<{ id?: string; title?: string }>({
    id: navState?.chapterId,
  });
  const [liveStats, setLiveStats] = useState({ doneCount: 0, mistakeCount: 0 });
  const [hudTick, setHudTick] = useState(0);

  useEffect(() => {
    setActiveTab(navState?.tab || "mindmap");
    setActiveChapter({ id: navState?.chapterId });
  }, [id, navState?.tab, navState?.chapterId]);

  useEffect(() => {
    if (!data) return;
    saveLastStudySession({
      subjectId: data.id,
      subjectCode: data.code,
      subjectName: data.name,
      subjectColor: data.color,
      subjectIcon: data.icon,
      tab: activeTab,
      chapterId: activeChapter.id,
      chapterTitle: activeChapter.title,
      updatedAt: Date.now(),
    });
  }, [data, activeTab, activeChapter.id, activeChapter.title]);

  const handleChapterChange = useCallback((chapterId: string, chapterTitle: string) => {
    setActiveChapter((prev) =>
      prev.id === chapterId && prev.title === chapterTitle ? prev : { id: chapterId, title: chapterTitle }
    );
  }, []);

  const handleStatsChange = useCallback((stats: { doneCount: number; mistakeCount: number }) => {
    setLiveStats((prev) => {
      if (prev.doneCount === stats.doneCount && prev.mistakeCount === stats.mistakeCount) {
        return prev;
      }
      setHudTick((t) => t + 1);
      return stats;
    });
  }, []);

  if (!data) {
    return (
      <Shell hudTick={hudTick}>
        <div className="loading">
          <Compass size={32} className="spin-icon" />
          <p>Đang tải nội dung môn học...</p>
        </div>
      </Shell>
    );
  }

  const pct = data.stats.clean > 0 ? Math.min(100, Math.round((liveStats.doneCount / data.stats.clean) * 100)) : 0;

  return (
    <Shell hudTick={hudTick}>
      <Link to="/" onClick={() => sound.playClick()} className="back-link">
        <ChevronLeft size={18} /> Danh sách môn học
      </Link>

      <section className="world-head compact-study-head" style={{ "--accent": data.color } as React.CSSProperties}>
        <div className="world-head-content">
          <div className="eyebrow">
            <BookOpen size={14} /> KHÔNG GIAN HỌC TẬP
          </div>
          <div className="world-title-row">
            <div className="world-crest-icon">
              <SubjectIcon name={data.icon} size={32} />
            </div>
            <h1>{data.code}</h1>
          </div>
          <p>
            {data.name} • {data.stats.chapters} chương • {data.stats.clean} câu hỏi • {data.stats.concepts} nhánh kiến thức
          </p>
        </div>

        <div className="study-head-metrics">
          <div className="study-metric-box">
            <b>{pct}%</b>
            <span>{liveStats.doneCount}/{data.stats.clean} câu đã luyện</span>
          </div>
          <button
            type="button"
            className={`study-metric-box clickable ${liveStats.mistakeCount > 0 ? "has-mistakes" : "clean"}`}
            onClick={() => {
              sound.playClick();
              setActiveTab("mistakes");
            }}
            title="Mở Sổ lỗi sai"
          >
            <b>{liveStats.mistakeCount}</b>
            <span>{liveStats.mistakeCount > 0 ? "Câu cần sửa lỗi" : "Sạch lỗi sai ✓"}</span>
          </button>
        </div>
      </section>

      <StudyWorkspace
        key={data.id}
        data={data}
        activeTab={activeTab}
        initialChapterId={navState?.chapterId}
        onChapterChange={handleChapterChange}
        onTabChange={setActiveTab}
        onStatsChange={handleStatsChange}
      />
    </Shell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/world/:id" element={<SubjectPage />} />
      <Route path="/world/:id/*" element={<SubjectPage />} />
      <Route path="*" element={<Dashboard />} />
    </Routes>
  );
}
