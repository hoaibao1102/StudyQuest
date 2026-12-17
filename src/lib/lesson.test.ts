import { describe, expect, test } from "vitest";
import { buildLessonSteps, highlightKeywords, allCheckpointsPassed, selectLessonKnowledge, extractKeyAnchors } from "./lesson";
import { translateConceptSentence } from "./translate";
import type { Knowledge, Question } from "../types";

const knowledge: Knowledge[] = [{
  id:"PRM393-ANIM-CURVES", subjectId:"prm393", chapterId:"PRM393-CH-ANIMATION",
  title:"CurvedAnimation and animation curves",
  summary:["CurvedAnimation áp dụng đường cong phi tuyến vào AnimationController.", "Curves.bounceOut tạo hiệu ứng nảy tự nhiên."],
  traps:["Dễ nhầm bounceOut với linear."]
}];
const questions = [{
  id:"Q1", subjectId:"prm393", chapterId:"PRM393-CH-ANIMATION", conceptId:"PRM393-ANIM-CURVES",
  type:"single", requiredAnswers:1, question:"Curve nào tạo hiệu ứng nảy?", options:[{id:"A",label:"A",text:"bounceOut"},{id:"B",label:"B",text:"linear"}],
  correctAnswerIds:["A"], explanation:"bounceOut mô phỏng độ nảy.", trap:"Đừng chọn linear.", difficulty:2, tags:[], frequency:1, qualityStatus:"clean"
}] as Question[];

describe("interactive lesson builder", () => {
  test("turns dry knowledge into concept with rich content and checkpoint steps", () => {
    const steps = buildLessonSteps(knowledge, questions);
    expect(steps.map(s => s.type)).toEqual(["intro", "concept", "checkpoint"]);
    expect(steps.at(-1)?.question?.id).toBe("Q1");
  });

  test("blocks the challenge until every checkpoint is answered correctly", () => {
    const steps = buildLessonSteps(knowledge, questions);
    expect(allCheckpointsPassed(steps, {})).toBe(false);
    expect(allCheckpointsPassed(steps, { "PRM393-ANIM-CURVES:checkpoint": false })).toBe(false);
    expect(allCheckpointsPassed(steps, { "PRM393-ANIM-CURVES:checkpoint": true })).toBe(true);
  });

  test("includes textbook-only knowledge in a four-concept lesson", () => {
    const entries = [1, 2, 3, 4, 5].map(index => ({
      ...knowledge[0],
      id: `MLN111-C2-${String(index).padStart(2, "0")}`,
      title: `Concept ${index}`,
    }));
    const questionConceptIds = new Set(entries.slice(0, 4).map(entry => entry.id));
    const selected = selectLessonKnowledge(entries, questionConceptIds, 4);
    expect(selected).toHaveLength(4);
    expect(selected.some(entry => entry.id === "MLN111-C2-05")).toBe(true);
  });

  test("highlights meaningful terms without matching tiny words", () => {
    const parts = highlightKeywords("CurvedAnimation dùng AnimationController và bounceOut", ["CurvedAnimation","AnimationController","bounceOut","và"]);
    expect(parts.filter(p=>p.highlight).map(p=>p.text)).toEqual(["CurvedAnimation","AnimationController","bounceOut"]);
  });

  test("extracts Vietnamese milestones, quoted terms, and concise exam answers instead of broken single syllables", () => {
    const vnrConcept: Knowledge = {
      id: "VNR202-C5-02",
      subjectId: "vnr202",
      chapterId: "VNR202-C5",
      title: "Đường lối đổi mới của Đại hội VI (1986)",
      summary: [
        "Trọng tâm là đổi mới cơ chế quản lý: xóa bỏ cơ chế tập trung quan liêu, bao cấp; phát triển kinh tế nhiều thành phần.",
        'Các mốc sau Đại hội VI: Khoán 10 trong nông nghiệp (4/1988); Hội nghị Trung ương 6 khóa VI (3/1989) lần đầu dùng thuật ngữ "hệ thống chính trị".',
      ],
      traps: [],
    };
    const vnrQs: Question[] = [{
      id: "Q-VNR",
      subjectId: "vnr202",
      chapterId: "VNR202-C5",
      conceptId: "VNR202-C5-02",
      type: "single",
      requiredAnswers: 1,
      question: "Đại hội VI xác định trọng tâm đổi mới là lĩnh vực nào?",
      options: [
        { id: "A", label: "A", text: "Đổi mới tư duy kinh tế" },
        { id: "B", label: "B", text: "Tất cả các phương án trên" },
      ],
      correctAnswerIds: ["A"],
      explanation: "",
      trap: "",
      difficulty: 2,
      tags: [],
      frequency: 3,
      qualityStatus: "clean",
    }];
    const anchors = extractKeyAnchors(vnrConcept, vnrQs);
    const texts = anchors.map(a => a.text);
    expect(texts).not.toContain("đường");
    expect(texts.some(t => t.includes("Đại hội VI"))).toBe(true);
    expect(texts).toContain("Khoán 10");
    expect(texts).toContain("hệ thống chính trị");
    expect(texts).toContain("Đổi mới tư duy kinh tế");
  });

  test("does not duplicate Vietnamese sentences containing semicolons when translating", () => {
    const vi = 'Các mốc sau Đại hội VI: Khoán 10 (4/1988); Hội nghị Trung ương 6 khóa VI (3/1989).';
    expect(translateConceptSentence(vi)).toBe(vi);
  });

  test("includes all concepts and all summary bullets without truncating at 4, while capping checkpoints at 5", () => {
    const manyConcepts: Knowledge[] = Array.from({ length: 7 }, (_, i) => ({
      id: `MLN122-C2-0${i + 1}`,
      subjectId: "mln122",
      chapterId: "MLN122-C2",
      title: `Khái niệm ${i + 1}`,
      summary: ["Ý 1", "Ý 2", "Ý 3", "Ý 4", "Ý 5", "Ý 6"],
      traps: ["Bẫy mẫu"],
    }));
    const manyQuestions: Question[] = manyConcepts.map((c, i) => ({
      ...questions[0],
      id: `QM${i + 1}`,
      subjectId: "mln122",
      chapterId: "MLN122-C2",
      conceptId: c.id,
    }));
    const steps = buildLessonSteps(manyConcepts, manyQuestions);
    const conceptSteps = steps.filter((s) => s.type === "concept");
    const checkpointSteps = steps.filter((s) => s.type === "checkpoint");
    expect(conceptSteps).toHaveLength(7);
    expect(conceptSteps[0].content).toHaveLength(6);
    expect(checkpointSteps).toHaveLength(5);
  });
});
