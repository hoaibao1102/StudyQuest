import type { Knowledge, Question } from "../types";

export type LessonStepType = "intro" | "concept" | "example" | "trap" | "checkpoint";
export interface LessonStep {
  id: string;
  type: LessonStepType;
  title: string;
  eyebrow: string;
  content: string[];
  concept?: Knowledge;
  question?: Question;
}

export function selectLessonKnowledge(
  knowledge: Knowledge[],
  questionConceptIds: Set<string>,
  limit = 4,
): Knowledge[] {
  if (knowledge.length <= limit) return knowledge;
  const textbookOnly = knowledge.filter(entry => !questionConceptIds.has(entry.id));
  const questionBacked = knowledge.filter(entry => questionConceptIds.has(entry.id));
  if (!textbookOnly.length) return knowledge.slice(0, limit);
  return [...questionBacked.slice(0, limit - 1), textbookOnly[0]];
}

export function buildLessonSteps(knowledge: Knowledge[], questions: Question[]): LessonStep[] {
  if (!knowledge.length) return [];
  const allConcepts = knowledge;
  const maxCheckpoints = 5;

  // Pick up to 5 evenly-distributed checkpoint questions across the chapter's concepts
  const conceptQuestionPairs = allConcepts
    .map((concept, index) => {
      const candidates = questions
        .filter((q) => q.conceptId === concept.id && q.qualityStatus === "clean" && q.correctAnswerIds.length > 0)
        .sort((a, b) => (b.frequency || 1) - (a.frequency || 1));
      return candidates.length > 0 ? { index, conceptId: concept.id, question: candidates[0] } : null;
    })
    .filter((item): item is { index: number; conceptId: string; question: Question } => item !== null);

  const checkpointByConceptId = new Map<string, Question>();
  if (conceptQuestionPairs.length <= maxCheckpoints) {
    for (const pair of conceptQuestionPairs) {
      checkpointByConceptId.set(pair.conceptId, pair.question);
    }
  } else {
    for (let slot = 0; slot < maxCheckpoints; slot++) {
      const pickIdx = Math.round((slot * (conceptQuestionPairs.length - 1)) / (maxCheckpoints - 1));
      const pair = conceptQuestionPairs[pickIdx];
      if (pair) checkpointByConceptId.set(pair.conceptId, pair.question);
    }
  }

  const totalCheckpoints = checkpointByConceptId.size;
  const steps: LessonStep[] = [{
    id: "intro",
    type: "intro",
    eyebrow: "NHIỆM VỤ MỚI",
    title: `Giải mã trọn vẹn ${allConcepts.length} mảnh kiến thức`,
    content: [
      `Chương này gồm ${allConcepts.length} mục lý thuyết cốt lõi, kèm bẫy dễ nhầm và điểm hay ra thi.`,
      totalCheckpoints > 0
        ? `Hoàn thành ${totalCheckpoints} checkpoint nhanh để mở cổng chiến đấu ngay phía trước.`
        : "Đọc kỹ các ý cốt lõi để sẵn sàng chinh phục thử thách trắc nghiệm.",
    ],
  }];

  let checkpointOrder = 0;
  allConcepts.forEach((concept, index) => {
    steps.push({
      id: `${concept.id}:concept`,
      type: "concept",
      eyebrow: `MẢNH GHÉP ${index + 1}/${allConcepts.length}`,
      title: concept.title,
      content: concept.summary,
      concept,
    });
    const question = checkpointByConceptId.get(concept.id);
    if (question) {
      checkpointOrder += 1;
      steps.push({
        id: `${concept.id}:checkpoint`,
        type: "checkpoint",
        eyebrow: `CHECKPOINT ${checkpointOrder}/${totalCheckpoints}`,
        title: "Kiểm tra trí nhớ",
        content: [],
        concept,
        question,
      });
    }
  });
  return steps;
}

export interface ExamTakeaway {
  id: string;
  question: string;
  answer: string;
  explanation: string;
  frequency: number;
}

export function getExamTakeaways(conceptId: string, questions: Question[], limit = 3): ExamTakeaway[] {
  return questions
    .filter((q) => q.conceptId === conceptId && q.qualityStatus === "clean" && q.correctAnswerIds.length > 0)
    .sort((a, b) => (b.frequency || 1) - (a.frequency || 1) || (b.explanation.length > 0 ? 1 : 0) - (a.explanation.length > 0 ? 1 : 0))
    .slice(0, limit)
    .map((q) => {
      const answer = q.correctAnswerIds
        .map((id) => q.options.find((o) => o.id === id)?.text)
        .filter(Boolean)
        .join(" / ");
      return {
        id: q.id,
        question: q.question,
        answer,
        explanation: q.explanation,
        frequency: q.frequency || 1,
      };
    });
}

export interface HighlightPart { text:string; highlight:boolean }
export function highlightKeywords(text:string, keywords:string[]):HighlightPart[] {
  const useful = [...new Set(keywords.map(x=>x.trim()).filter(x=>x.length>=5))].sort((a,b)=>b.length-a.length);
  if (!useful.length) return [{text,highlight:false}];
  const escaped = useful.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`,"gi");
  return text.split(regex).filter(Boolean).map(part=>({text:part,highlight:useful.some(k=>k.toLowerCase()===part.toLowerCase())}));
}

export function lessonKeywords(concept?:Knowledge):string[] {
  if (!concept) return [];
  return concept.title.split(/\s+|\/|&/).map(x=>x.replace(/[^\p{L}\p{N}-]/gu,"")).filter(x=>x.length>=5).slice(0,8);
}

export type KeyAnchorKind = "milestone" | "term" | "answer";
export interface KeyAnchor {
  text: string;
  kind: KeyAnchorKind;
}

const GENERIC_ANSWER_RE =
  /^(tất cả|cả\s+[a-d]|cả\s+hai|cả\s+ba|đúng|sai|không\s+có|phương án|đáp án|all of the above|none of the above|both\s+[a-d]|true|false)$/i;

function cleanAnchorText(raw: string): string {
  let s = raw
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/^["“'‘\[]+|["”'’\],.;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.startsWith("(") && s.endsWith(")")) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

/** Trích xuất "Mốc & Cụm từ ăn điểm" hoàn chỉnh cho cả môn tiếng Việt và tiếng Anh */
export function extractKeyAnchors(
  concept?: Knowledge,
  questions: Question[] = [],
  limit = 6
): KeyAnchor[] {
  if (!concept) return [];

  const result: KeyAnchor[] = [];
  const seenLower = new Set<string>();

  const pushAnchor = (raw: string, kind: KeyAnchorKind, maxCountForKind?: number) => {
    if (result.length >= limit) return;
    if (maxCountForKind !== undefined) {
      const curKindCount = result.filter((a) => a.kind === kind).length;
      if (curKindCount >= maxCountForKind) return;
    }
    const text = cleanAnchorText(raw);
    if (text.length < 3 || text.length > 46) return;
    if (GENERIC_ANSWER_RE.test(text)) return;
    const lower = text.toLowerCase();
    if (seenLower.has(lower)) return;
    // Tránh trùng lồng nhau (ví dụ đã có "Đại hội VI (1986)" thì không thêm "1986" rời)
    for (const existing of seenLower) {
      if (existing.includes(lower) || lower.includes(existing)) return;
    }
    seenLower.add(lower);
    result.push({ text, kind });
  };

  const corpus = [concept.title, ...concept.summary].map((s) => s.replace(/\*\*/g, "")).join(" \n ");

  // 1. Mốc lịch sử / Đại hội / Hội nghị / Khoán / Ngày tháng năm (tránh \b trước ký tự Unicode như Đ)
  const milestonePatterns = [
    /Đại hội\s+[IVXLCDM]+(?:\s*\(\d{4}\))?/g,
    /Hội nghị\s+(?:Trung ương|TW)\s*\d+(?:\s*khóa\s*[IVXLCDM]+)?/gi,
    /Khoán\s+\d+\b/gi,
    /(?:Cương lĩnh chính trị đầu tiên|Luận cương(?:\s+chính trị)?(?:\s+tháng\s*\d{1,2}\/\d{4})?)/gi,
    /\b\d{1,2}\/\d{1,2}\/\d{4}\b/g,
    /\b\d{1,2}\/(?:18|19|20)\d{2}\b/g,
    /\b(?:18|19|20)\d{2}\s*[–-]\s*(?:18|19|20)\d{2}\b/g,
  ];
  for (const re of milestonePatterns) {
    for (const m of corpus.matchAll(re)) {
      pushAnchor(m[0], "milestone", 3);
    }
  }

  // 2. Thuật ngữ trong ngoặc kép ("hệ thống chính trị", "quả trứng", ...)
  for (const m of corpus.matchAll(/["“]([^"”]{4,42})["”]/g)) {
    const inner = cleanAnchorText(m[1]);
    const wordCount = inner.split(/\s+/).length;
    if (wordCount <= 7 && !/[.!?]/.test(inner)) {
      pushAnchor(inner, "term", 2);
    }
  }

  // 3. Ký hiệu kỹ thuật / CamelCase / dot.notation / chuẩn (Flutter, IT, AI Ethics)
  for (const m of corpus.matchAll(/\b(?:[A-Z][a-z]+[A-Z][A-Za-z0-9]*|[A-Z][A-Za-z0-9]+\.[a-z][A-Za-z0-9]+|IEEE\s+\d+|GDPR|HIPAA|ISO\s*\d+|OECD|Asilomar|ANI|AGI|ASI)\b/g)) {
    pushAnchor(m[0], "term", 2);
  }

  // 4. Cụm đáp án đúng ngắn gọn từ các câu hỏi đề thi thật (ưu tiên tần suất ra thi cao)
  const cleanQs = [...questions]
    .filter((q) => q.qualityStatus === "clean" && q.correctAnswerIds.length > 0)
    .sort((a, b) => (b.frequency || 1) - (a.frequency || 1));

  for (const q of cleanQs) {
    if (result.length >= limit) break;
    for (const ansId of q.correctAnswerIds) {
      const opt = q.options.find((o) => o.id === ansId);
      if (!opt) continue;
      const candidate = cleanAnchorText(opt.text);
      const wordCount = candidate.split(/\s+/).length;
      if (candidate.length >= 4 && candidate.length <= 38 && wordCount <= 6) {
        pushAnchor(candidate, "answer", 3);
      }
    }
  }

  // 5. Fallback theo cụm nghĩa nguyên vẹn từ tiêu đề (tuyệt đối không chặt 1 từ rời tiếng Việt)
  if (result.length < 2) {
    const clauses = concept.title
      .split(/\s*(?:[:/&,–—(]|\s-\s|\svà\s)\s*/i)
      .map(cleanAnchorText)
      .filter((c) => c.length >= 4 && c.length <= 42);
    for (const clause of clauses) {
      if (clause.toLowerCase() === concept.title.trim().toLowerCase() && clauses.length === 1) {
        continue;
      }
      pushAnchor(clause, "term", 3);
    }
  }

  return result.slice(0, limit);
}

export function allCheckpointsPassed(steps: LessonStep[], results: Record<string, boolean>): boolean {
  const checkpoints = steps.filter(s => s.type === "checkpoint");
  return checkpoints.every(s => results[s.id] === true);
}

export function checkpointStats(steps: LessonStep[], results: Record<string, boolean>) {
  const checkpoints = steps.filter(s => s.type === "checkpoint");
  return { total: checkpoints.length, passed: checkpoints.filter(s => results[s.id] === true).length };
}
