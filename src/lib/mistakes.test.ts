import { beforeEach, describe, expect, test } from "vitest";
import {
  clearSubjectMistakes,
  countSubjectMistakes,
  groupMistakesByConcept,
  loadSubjectMistakes,
  MISTAKES_STORAGE_KEY,
  recordAnswerOutcome,
  removeMistake,
} from "./mistakes";
import type { Knowledge, Question } from "../types";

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

const sampleQuestions: Question[] = [
  {
    id: "Q1",
    subjectId: "mln122",
    chapterId: "MLN122-C2",
    conceptId: "MLN122-C2-01",
    type: "single",
    requiredAnswers: 1,
    question: "Lao động trừu tượng tạo ra thuộc tính nào của hàng hóa?",
    options: [
      { id: "A", label: "A", text: "Giá trị" },
      { id: "B", label: "B", text: "Giá trị sử dụng" },
    ],
    correctAnswerIds: ["A"],
    explanation: "Lao động trừu tượng tạo ra giá trị hàng hóa.",
    trap: "",
    difficulty: 2,
    tags: [],
    frequency: 3,
    qualityStatus: "clean",
  },
  {
    id: "Q2",
    subjectId: "mln122",
    chapterId: "MLN122-C2",
    conceptId: "MLN122-C2-01",
    type: "single",
    requiredAnswers: 1,
    question: "Tăng năng suất lao động làm lượng giá trị 1 đơn vị hàng hóa thay đổi thế nào?",
    options: [
      { id: "A", label: "A", text: "Giảm xuống" },
      { id: "B", label: "B", text: "Không đổi" },
    ],
    correctAnswerIds: ["A"],
    explanation: "Lượng giá trị 1 sản phẩm tỷ lệ nghịch với năng suất lao động.",
    trap: "",
    difficulty: 2,
    tags: [],
    frequency: 2,
    qualityStatus: "clean",
  },
  {
    id: "Q3",
    subjectId: "mln122",
    chapterId: "MLN122-C3",
    conceptId: "MLN122-C3-02",
    type: "single",
    requiredAnswers: 1,
    question: "Giá trị thặng dư tương đối thu được nhờ biện pháp nào?",
    options: [
      { id: "A", label: "A", text: "Tăng năng suất lao động xã hội" },
      { id: "B", label: "B", text: "Kéo dài ngày lao động" },
    ],
    correctAnswerIds: ["A"],
    explanation: "",
    trap: "",
    difficulty: 2,
    tags: [],
    frequency: 2,
    qualityStatus: "clean",
  },
];

const sampleKnowledge: Knowledge[] = [
  {
    id: "MLN122-C2-01",
    subjectId: "mln122",
    chapterId: "MLN122-C2",
    title: "Hàng hóa và lượng giá trị",
    summary: ["Hàng hóa có 2 thuộc tính: giá trị sử dụng và giá trị."],
    traps: ["Dễ nhầm năng suất lao động với cường độ lao động."],
  },
  {
    id: "MLN122-C3-02",
    subjectId: "mln122",
    chapterId: "MLN122-C3",
    title: "Phương pháp sản xuất giá trị thặng dư",
    summary: ["Có 2 phương pháp: tuyệt đối và tương đối."],
    traps: [],
  },
];

describe("mistake bank engine", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: makeStorage(),
      configurable: true,
      writable: true,
    });
    globalThis.localStorage.removeItem(MISTAKES_STORAGE_KEY);
  });

  test("records wrong answers, increments wrongCount, and clears immediately on first correct answer", () => {
    recordAnswerOutcome("mln122", sampleQuestions[0], ["B"], false, 1000);
    recordAnswerOutcome("mln122", sampleQuestions[0], ["B"], false, 2000);
    const list = loadSubjectMistakes("mln122");
    expect(list).toHaveLength(1);
    expect(list[0].wrongCount).toBe(2);
    expect(list[0].lastSelectedIds).toEqual(["B"]);

    // Answering correctly once clears the mistake immediately ("once" rule)
    const afterCorrect = recordAnswerOutcome("mln122", sampleQuestions[0], ["A"], true, 3000);
    expect(afterCorrect).toHaveLength(0);
    expect(countSubjectMistakes("mln122")).toBe(0);
  });

  test("groups mistakes by concept sorted by most weak questions first and links theory", () => {
    recordAnswerOutcome("mln122", sampleQuestions[0], ["B"], false, 1000);
    recordAnswerOutcome("mln122", sampleQuestions[1], ["B"], false, 1100);
    recordAnswerOutcome("mln122", sampleQuestions[2], ["B"], false, 1200);

    const groups = groupMistakesByConcept(loadSubjectMistakes("mln122"), sampleQuestions, sampleKnowledge);
    expect(groups).toHaveLength(2);
    expect(groups[0].conceptId).toBe("MLN122-C2-01");
    expect(groups[0].items).toHaveLength(2);
    expect(groups[0].concept?.traps[0]).toContain("năng suất lao động");
    expect(groups[1].conceptId).toBe("MLN122-C3-02");
  });

  test("supports removing a single mistake and clearing by chapter", () => {
    recordAnswerOutcome("mln122", sampleQuestions[0], ["B"], false, 1000);
    recordAnswerOutcome("mln122", sampleQuestions[1], ["B"], false, 1100);
    recordAnswerOutcome("mln122", sampleQuestions[2], ["B"], false, 1200);

    removeMistake("mln122", "Q1");
    expect(countSubjectMistakes("mln122")).toBe(2);

    const remaining = clearSubjectMistakes("mln122", "MLN122-C2");
    expect(remaining.map((e) => e.questionId)).toEqual(["Q3"]);
  });
});
