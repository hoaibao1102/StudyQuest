import type { Knowledge, Question } from "../types";

export const MISTAKES_STORAGE_KEY = "studyquest-mistakes-v1";

export interface MistakeEntry {
  questionId: string;
  chapterId: string;
  conceptId: string;
  wrongCount: number;
  lastWrongAt: number;
  lastSelectedIds: string[];
}

export type MistakesStore = Record<string, Record<string, MistakeEntry>>;

export interface MistakeConceptGroup {
  conceptId: string;
  chapterId: string;
  title: string;
  concept?: Knowledge;
  items: { entry: MistakeEntry; question: Question }[];
  totalWrongCount: number;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadAllMistakes(): MistakesStore {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(MISTAKES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as MistakesStore) : {};
  } catch {
    return {};
  }
}

function saveAllMistakes(store: MistakesStore): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(MISTAKES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota or privacy mode errors
  }
}

function sortEntries(entries: MistakeEntry[]): MistakeEntry[] {
  return [...entries].sort((a, b) => b.wrongCount - a.wrongCount || b.lastWrongAt - a.lastWrongAt);
}

export function loadSubjectMistakes(subjectId: string): MistakeEntry[] {
  const store = loadAllMistakes();
  const map = store[subjectId] || {};
  return sortEntries(Object.values(map));
}

export function countSubjectMistakes(subjectId: string): number {
  const store = loadAllMistakes();
  return Object.keys(store[subjectId] || {}).length;
}

/**
 * Record an answer across any quiz/study mode.
 * - Wrong answer: add to mistake bank or increment wrongCount.
 * - Correct answer: immediately clear from mistake bank ("once" rule).
 */
export function recordAnswerOutcome(
  subjectId: string,
  question: Pick<Question, "id" | "chapterId" | "conceptId">,
  selectedIds: string[],
  isCorrect: boolean,
  now = Date.now(),
): MistakeEntry[] {
  const store = loadAllMistakes();
  const subjectMap: Record<string, MistakeEntry> = { ...(store[subjectId] || {}) };

  if (isCorrect) {
    if (subjectMap[question.id]) {
      delete subjectMap[question.id];
      store[subjectId] = subjectMap;
      saveAllMistakes(store);
    }
    return sortEntries(Object.values(subjectMap));
  }

  const prev = subjectMap[question.id];
  subjectMap[question.id] = {
    questionId: question.id,
    chapterId: question.chapterId,
    conceptId: question.conceptId,
    wrongCount: (prev?.wrongCount || 0) + 1,
    lastWrongAt: now,
    lastSelectedIds: [...selectedIds],
  };
  store[subjectId] = subjectMap;
  saveAllMistakes(store);
  return sortEntries(Object.values(subjectMap));
}

export function removeMistake(subjectId: string, questionId: string): MistakeEntry[] {
  const store = loadAllMistakes();
  const subjectMap: Record<string, MistakeEntry> = { ...(store[subjectId] || {}) };
  if (subjectMap[questionId]) {
    delete subjectMap[questionId];
    store[subjectId] = subjectMap;
    saveAllMistakes(store);
  }
  return sortEntries(Object.values(subjectMap));
}

export function clearSubjectMistakes(subjectId: string, chapterId?: string): MistakeEntry[] {
  const store = loadAllMistakes();
  if (!chapterId) {
    store[subjectId] = {};
    saveAllMistakes(store);
    return [];
  }
  const subjectMap: Record<string, MistakeEntry> = {};
  for (const [qId, entry] of Object.entries(store[subjectId] || {})) {
    if (entry.chapterId !== chapterId) {
      subjectMap[qId] = entry;
    }
  }
  store[subjectId] = subjectMap;
  saveAllMistakes(store);
  return sortEntries(Object.values(subjectMap));
}

/**
 * Resolve valid mistake entries against live subject questions and group by concept
 * so learners can review weak theory & traps right alongside missed questions.
 */
export function groupMistakesByConcept(
  entries: MistakeEntry[],
  questions: Question[],
  knowledge: Knowledge[],
): MistakeConceptGroup[] {
  const qMap = new Map(questions.map((q) => [q.id, q]));
  const kMap = new Map(knowledge.map((k) => [k.id, k]));
  const groups = new Map<string, MistakeConceptGroup>();

  for (const entry of entries) {
    const question = qMap.get(entry.questionId);
    if (!question) continue;
    const conceptId = question.conceptId || entry.conceptId || "UNKNOWN";
    const concept = kMap.get(conceptId);
    let group = groups.get(conceptId);
    if (!group) {
      group = {
        conceptId,
        chapterId: question.chapterId,
        title: concept?.title || `Khái niệm ${conceptId}`,
        concept,
        items: [],
        totalWrongCount: 0,
      };
      groups.set(conceptId, group);
    }
    group.items.push({ entry, question });
    group.totalWrongCount += entry.wrongCount;
  }

  return [...groups.values()].sort(
    (a, b) => b.items.length - a.items.length || b.totalWrongCount - a.totalWrongCount,
  );
}
