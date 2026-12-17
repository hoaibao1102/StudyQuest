import { beforeEach, describe, expect, test } from "vitest";
import {
  evaluateConceptQuiz,
  loadConceptQuizRecords,
  mergeRetryIntoRecord,
  MINDMAP_QUIZ_STORAGE_KEY,
  PASS_THRESHOLD,
  pickNextPendingIndex,
  saveConceptQuizRecord,
} from "./mindmap-quiz";

const makeStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  } as Storage;
};

describe("mindmap quick quiz evaluator", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: makeStorage(),
      configurable: true,
      writable: true,
    });
    globalThis.localStorage.removeItem(MINDMAP_QUIZ_STORAGE_KEY);
  });

  test("marks branch passed only when accuracy reaches 95% threshold", () => {
    const ids = Array.from({ length: 24 }, (_, i) => `Q${i + 1}`);
    const answers22: Record<string, boolean> = {};
    ids.forEach((id, i) => {
      answers22[id] = i < 22; // 22/24 = 92% (< 95%)
    });
    const recFail = evaluateConceptQuiz("MLN131-C2-01", answers22, ids);
    expect(recFail.accuracy).toBe(92);
    expect(recFail.passed).toBe(false);
    expect(recFail.wrongIds).toEqual(["Q23", "Q24"]);

    const answers23: Record<string, boolean> = { ...answers22, Q23: true }; // 23/24 = 96% (>= 95%)
    const recPass = evaluateConceptQuiz("MLN131-C2-01", answers23, ids, { prev: recFail });
    expect(recPass.accuracy).toBe(96);
    expect(recPass.passed).toBe(true);
    expect(PASS_THRESHOLD).toBe(95);
    expect(recPass.bestAccuracy).toBe(96);
  });

  test("merges targeted wrong-only retry back into overall concept record and lifts to passed", () => {
    const ids = Array.from({ length: 24 }, (_, i) => `Q${i + 1}`);
    const prev = evaluateConceptQuiz(
      "MLN131-C2-01",
      Object.fromEntries(ids.map((id, i) => [id, i < 22])),
      ids,
    );
    expect(prev.passed).toBe(false);

    const updated = mergeRetryIntoRecord("MLN131-C2-01", { Q23: true, Q24: true }, ids, prev);
    expect(updated.correct).toBe(24);
    expect(updated.accuracy).toBe(100);
    expect(updated.passed).toBe(true);
    expect(updated.wrongIds).toEqual([]);
  });

  test("persists concept quiz records including bestSpeedScore", () => {
    const ids = ["Q1", "Q2", "Q3", "Q4"];
    const speedRec = evaluateConceptQuiz(
      "C1",
      { Q1: true, Q2: true, Q3: true, Q4: true },
      ids,
      { isSpeedDrill: true },
    );
    saveConceptQuizRecord("mln131", speedRec);
    const loaded = loadConceptQuizRecords("mln131");
    expect(loaded["C1"].passed).toBe(true);
    expect(loaded["C1"].bestSpeedScore).toBe(100);
  });

  test("pickNextPendingIndex returns -1 when every question is answered instead of looping forever", () => {
    const ids = ["Q1", "Q2", "Q3"];
    expect(pickNextPendingIndex(ids, { Q1: true }, 0)).toBe(1);
    expect(pickNextPendingIndex(ids, { Q1: true, Q3: true }, 2)).toBe(1);
    expect(pickNextPendingIndex(ids, { Q1: true, Q2: false, Q3: true }, 2)).toBe(-1);
  });
});
