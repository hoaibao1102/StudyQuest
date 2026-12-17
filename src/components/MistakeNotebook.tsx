import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  XCircle,
} from "lucide-react";
import type { Knowledge, Question, SubjectData } from "../types";
import { groupMistakesByConcept, type MistakeEntry } from "../lib/mistakes";
import { sound } from "../lib/sound";

export interface MissedSessionItem {
  question: Question;
  selectedIds: string[];
}

export function MissedReviewPanel({
  missed,
  knowledge,
  onRetryMistakes,
  title = "Các câu vừa làm sai",
}: {
  missed: MissedSessionItem[];
  knowledge: Knowledge[];
  onRetryMistakes: (questions: Question[]) => void;
  title?: string;
}) {
  const [expanded, setExpanded] = useState(true);
  const conceptMap = useMemo(() => new Map(knowledge.map((k) => [k.id, k])), [knowledge]);

  if (missed.length === 0) return null;

  return (
    <div className="missed-review-panel">
      <div className="missed-review-head">
        <div className="missed-review-title-wrap">
          <div className="missed-review-icon">
            <ShieldAlert size={20} />
          </div>
          <div>
            <h3>
              {title} ({missed.length} câu)
            </h3>
            <p>Đã tự động lưu vào Sổ Lỗi Sai. Làm lại đúng 1 lần là gỡ khỏi sổ ngay!</p>
          </div>
        </div>

        <div className="missed-review-actions">
          <button
            type="button"
            className="btn primary retry-missed-cta"
            onClick={() => {
              sound.playClick();
              onRetryMistakes(missed.map((m) => m.question));
            }}
          >
            <RotateCcw size={16} /> Làm lại ngay {missed.length} câu sai
          </button>
          <button
            type="button"
            className="btn ghost missed-toggle-btn"
            onClick={() => {
              sound.playClick();
              setExpanded((v) => !v);
            }}
          >
            {expanded ? (
              <>
                Thu gọn <ChevronUp size={15} />
              </>
            ) : (
              <>
                Xem chi tiết <ChevronDown size={15} />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="missed-review-list">
          {missed.map(({ question, selectedIds }, idx) => {
            const concept = conceptMap.get(question.conceptId);
            const selectedText = selectedIds
              .map((id) => {
                const opt = question.options.find((o) => o.id === id);
                return opt ? `${opt.id}. ${opt.text}` : id;
              })
              .join(" | ");
            const correctText = question.correctAnswerIds
              .map((id) => {
                const opt = question.options.find((o) => o.id === id);
                return opt ? `${opt.id}. ${opt.text}` : id;
              })
              .join(" | ");

            return (
              <article key={`${question.id}-${idx}`} className="missed-item-card">
                <div className="missed-item-top">
                  <span className="missed-item-num">Câu sai #{idx + 1}</span>
                  {concept && (
                    <span className="missed-concept-pill">
                      <BookOpen size={12} /> {concept.title}
                    </span>
                  )}
                </div>

                <p className="missed-item-prompt">{question.question}</p>

                <div className="missed-answers-compare">
                  {selectedText && (
                    <div className="missed-ans-row wrong">
                      <XCircle size={15} />
                      <span>
                        <b>Bạn chọn:</b> {selectedText}
                      </span>
                    </div>
                  )}
                  <div className="missed-ans-row correct">
                    <CheckCircle2 size={15} />
                    <span>
                      <b>Đáp án đúng:</b> {correctText}
                    </span>
                  </div>
                </div>

                {question.explanation && (
                  <div className="missed-explanation-box">
                    <Lightbulb size={14} />
                    <span>{question.explanation}</span>
                  </div>
                )}

                {concept && concept.traps.length > 0 && (
                  <div className="missed-trap-mini">
                    <AlertTriangle size={13} />
                    <span>
                      <b>Bẫy hay gặp:</b> {concept.traps[0]}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MistakeNotebook({
  data,
  mistakes,
  onStartDrill,
  onRemoveMistake,
  onClearMistakes,
}: {
  data: SubjectData;
  mistakes: MistakeEntry[];
  onStartDrill: (questions: Question[], label: string) => void;
  onRemoveMistake: (questionId: string) => void;
  onClearMistakes: (chapterId?: string) => void;
}) {
  const [chapterFilter, setChapterFilter] = useState<string>("all");
  const [expandedConcepts, setExpandedConcepts] = useState<Record<string, boolean>>({});

  const chapterTitleMap = useMemo(
    () => new Map(data.chapters.map((ch, idx) => [ch.id, `Chương ${idx + 1}: ${ch.title}`])),
    [data.chapters],
  );

  const filteredEntries = useMemo(() => {
    if (chapterFilter === "all") return mistakes;
    return mistakes.filter((m) => m.chapterId === chapterFilter);
  }, [mistakes, chapterFilter]);

  const groups = useMemo(
    () => groupMistakesByConcept(filteredEntries, data.questions, data.knowledge),
    [filteredEntries, data.questions, data.knowledge],
  );

  const allFilteredQuestions = useMemo(
    () => groups.flatMap((g) => g.items.map((item) => item.question)),
    [groups],
  );

  const toggleExpand = (conceptId: string) => {
    sound.playClick();
    setExpandedConcepts((prev) => ({ ...prev, [conceptId]: !prev[conceptId] }));
  };

  return (
    <div className="mistake-notebook">
      <div className="mistake-hero-bar">
        <div className="mistake-hero-left">
          <div className={`mistake-hero-icon ${allFilteredQuestions.length === 0 ? "clean" : ""}`}>
            {allFilteredQuestions.length === 0 ? <ShieldCheck size={26} /> : <ShieldAlert size={26} />}
          </div>
          <div>
            <h3>Sổ Lỗi Sai &amp; Điểm Yếu ({data.code})</h3>
            <p>
              Mọi câu làm sai từ Vượt ải, Đấu trường tự do, Ôn chương và Sơ đồ tư duy đều tự gom về đây. Trả lời đúng{" "}
              <b>1 lần</b> sẽ gỡ khỏi sổ ngay.
            </p>
          </div>
        </div>

        <div className="mistake-hero-controls">
          <select
            className="mistake-chapter-select"
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
          >
            <option value="all">Tất cả các chương ({mistakes.length} lỗi)</option>
            {data.chapters.map((ch, idx) => {
              const count = mistakes.filter((m) => m.chapterId === ch.id).length;
              return (
                <option key={ch.id} value={ch.id}>
                  Chương {idx + 1}: {ch.title} ({count})
                </option>
              );
            })}
          </select>

          {allFilteredQuestions.length > 0 && (
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                sound.playClick();
                const scopeLabel =
                  chapterFilter === "all"
                    ? `SỔ LỖI SAI (${allFilteredQuestions.length} CÂU)`
                    : `LỖI SAI ${chapterTitleMap.get(chapterFilter) || chapterFilter}`;
                onStartDrill(allFilteredQuestions, scopeLabel);
              }}
            >
              <Swords size={16} /> Luyện lại tất cả {allFilteredQuestions.length} câu sai
            </button>
          )}

          {allFilteredQuestions.length > 0 && (
            <button
              type="button"
              className="btn ghost mistake-clear-btn"
              title="Xóa danh sách lỗi sai đang lọc"
              onClick={() => {
                sound.playClick();
                onClearMistakes(chapterFilter === "all" ? undefined : chapterFilter);
              }}
            >
              <Trash2 size={15} /> Xóa sổ
            </button>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="mistake-empty-state">
          <div className="mistake-empty-badge">
            <ShieldCheck size={40} />
          </div>
          <h4>Sổ Lỗi Sai đang sạch bóng!</h4>
          <p>
            {mistakes.length === 0
              ? "Bạn chưa có câu hỏi nào bị làm sai ở môn này. Cứ tự tin luyện tập — câu nào sai hệ thống sẽ gom ngay vào đây kèm lý thuyết để bạn ôn tập trung."
              : "Chương này không còn câu sai nào! Bạn có thể chọn chương khác ở bộ lọc phía trên."}
          </p>
        </div>
      ) : (
        <div className="mistake-cluster-list">
          {groups.map((group) => {
            const isOpen = expandedConcepts[group.conceptId] ?? false;
            return (
              <section key={group.conceptId} className="mistake-cluster-card">
                <div className="mistake-cluster-head">
                  <div className="mistake-cluster-info">
                    <div className="mistake-cluster-meta">
                      <span className="mistake-chapter-chip">
                        {chapterTitleMap.get(group.chapterId) || group.chapterId}
                      </span>
                      <span className="mistake-count-chip">
                        <ShieldAlert size={12} /> {group.items.length} câu sai • {group.totalWrongCount} lần nhầm
                      </span>
                    </div>
                    <h4>{group.title}</h4>
                  </div>

                  <div className="mistake-cluster-actions">
                    <button
                      type="button"
                      className="btn primary small-drill-btn"
                      onClick={() => {
                        sound.playClick();
                        onStartDrill(
                          group.items.map((i) => i.question),
                          `ÔN LỖI SAI: ${group.title}`,
                        );
                      }}
                    >
                      <RotateCcw size={14} /> Ôn lại {group.items.length} câu sai mục này
                    </button>
                    <button
                      type="button"
                      className="btn ghost small-toggle-btn"
                      onClick={() => toggleExpand(group.conceptId)}
                    >
                      {isOpen ? (
                        <>
                          Ẩn câu hỏi <ChevronUp size={14} />
                        </>
                      ) : (
                        <>
                          Xem {group.items.length} câu <ChevronDown size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Inline theory + trap refresher so the learner patches the exact gap before retrying */}
                {group.concept && (group.concept.summary.length > 0 || group.concept.traps.length > 0) && (
                  <div className="mistake-theory-refresher">
                    <div className="refresher-label">
                      <Sparkles size={13} /> ÔN NHANH LÝ THUYẾT &amp; BẪY TRƯỚC KHI LÀM LẠI
                    </div>
                    {group.concept.summary.length > 0 && (
                      <ul className="refresher-bullets">
                        {group.concept.summary.slice(0, 5).map((line, i) => (
                          <li key={i}>{line.replace(/\*\*/g, "")}</li>
                        ))}
                      </ul>
                    )}
                    {group.concept.traps.length > 0 && (
                      <div className="refresher-traps">
                        {group.concept.traps.map((trap, tIdx) => (
                          <div key={tIdx} className="refresher-trap-line">
                            <AlertTriangle size={14} />
                            <span>{trap}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {isOpen && (
                  <div className="mistake-cluster-questions">
                    {group.items.map(({ entry, question }) => {
                      const correctText = question.correctAnswerIds
                        .map((id) => {
                          const opt = question.options.find((o) => o.id === id);
                          return opt ? `${opt.id}. ${opt.text}` : id;
                        })
                        .join(" | ");
                      return (
                        <div key={question.id} className="mistake-q-row">
                          <div className="mistake-q-main">
                            <div className="mistake-q-badges">
                              <span className="wrong-times-pill">Sai {entry.wrongCount} lần</span>
                              <span className="diff-mini-pill">Độ khó {question.difficulty}</span>
                            </div>
                            <p className="mistake-q-text">{question.question}</p>
                            <div className="mistake-q-answer">
                              <CheckCircle2 size={14} />
                              <span>
                                <b>Đáp án đúng:</b> {correctText}
                              </span>
                            </div>
                            {question.explanation && <p className="mistake-q-exp">{question.explanation}</p>}
                          </div>
                          <button
                            type="button"
                            className="btn ghost dismiss-mistake-btn"
                            title="Đánh dấu đã nắm vững và gỡ khỏi sổ"
                            onClick={() => {
                              sound.playClick();
                              onRemoveMistake(question.id);
                            }}
                          >
                            <CheckCircle2 size={14} /> Đã nắm
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
