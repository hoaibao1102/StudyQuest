export const MINDMAP_QUIZ_STORAGE_KEY = "studyquest-mm-concept-quiz-v1";
export const PASS_THRESHOLD = 95;
export const SPEED_DRILL_SECONDS = 10;

export interface ConceptQuizRecord {
  conceptId: string;
  total: number;
  correct: number;
  accuracy: number;
  passed: boolean;
  wrongIds: string[];
  bestAccuracy: number;
  bestSpeedScore?: number;
  completedAt: number;
}

type ConceptQuizStore = Record<string, Record<string, ConceptQuizRecord>>;

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function loadStore(): ConceptQuizStore {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(MINDMAP_QUIZ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as ConceptQuizStore) : {};
  } catch {
    return {};
  }
}

export function loadConceptQuizRecords(subjectId: string): Record<string, ConceptQuizRecord> {
  return loadStore()[subjectId] || {};
}

export function saveConceptQuizRecord(
  subjectId: string,
  record: ConceptQuizRecord,
): Record<string, ConceptQuizRecord> {
  const store = loadStore();
  const nextSubject = { ...(store[subjectId] || {}), [record.conceptId]: record };
  store[subjectId] = nextSubject;
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(MINDMAP_QUIZ_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota / private mode errors
    }
  }
  return nextSubject;
}

/**
 * Evaluate a full-concept quiz run (normal or speed drill).
 */
export function evaluateConceptQuiz(
  conceptId: string,
  answersMap: Record<string, boolean>,
  allQuestionIds: string[],
  options: {
    prev?: ConceptQuizRecord;
    isSpeedDrill?: boolean;
    now?: number;
  } = {},
): ConceptQuizRecord {
  const total = allQuestionIds.length;
  const wrongIds = allQuestionIds.filter((id) => answersMap[id] !== true);
  const correct = Math.max(0, total - wrongIds.length);
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 100;
  const passed = accuracy >= PASS_THRESHOLD;
  const prevBest = options.prev?.bestAccuracy ?? 0;
  const prevBestSpeed = options.prev?.bestSpeedScore;

  return {
    conceptId,
    total,
    correct,
    accuracy,
    passed,
    wrongIds,
    bestAccuracy: Math.max(prevBest, accuracy),
    bestSpeedScore: options.isSpeedDrill
      ? Math.max(prevBestSpeed ?? 0, accuracy)
      : prevBestSpeed,
    completedAt: options.now ?? Date.now(),
  };
}

/**
 * Merge a targeted wrong-only retry run back into the concept's overall evaluation:
 * any previously wrong question now answered right is removed from wrongIds,
 * lifting overall accuracy (and passing >= 95% as soon as mistakes are fixed).
 */
export function mergeRetryIntoRecord(
  conceptId: string,
  retryAnswers: Record<string, boolean>,
  allQuestionIds: string[],
  prev?: ConceptQuizRecord,
  now = Date.now(),
): ConceptQuizRecord {
  const total = allQuestionIds.length;
  const validSet = new Set(allQuestionIds);
  const prevWrongSet = new Set((prev?.wrongIds ?? []).filter((id) => validSet.has(id)));

  for (const [qId, isCorrect] of Object.entries(retryAnswers)) {
    if (!validSet.has(qId)) continue;
    if (isCorrect) prevWrongSet.delete(qId);
    else prevWrongSet.add(qId);
  }

  const wrongIds = allQuestionIds.filter((id) => prevWrongSet.has(id));
  const correct = Math.max(0, total - wrongIds.length);
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 100;
  const passed = accuracy >= PASS_THRESHOLD;

  return {
    conceptId,
    total,
    correct,
    accuracy,
    passed,
    wrongIds,
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
    bestSpeedScore: prev?.bestSpeedScore,
    completedAt: now,
  };
}

/**
 * Find the next unanswered question index in the active pool.
 * Returns -1 when EVERY question in the active pool has been answered (no infinite loop!).
 */
export function pickNextPendingIndex(
  questionIds: string[],
  answeredMap: Record<string, boolean>,
  currentIdx: number,
): number {
  const n = questionIds.length;
  if (n === 0) return -1;
  for (let step = 1; step <= n; step++) {
    const candidate = (currentIdx + step) % n;
    if (!(questionIds[candidate] in answeredMap)) {
      return candidate;
    }
  }
  return -1;
}
