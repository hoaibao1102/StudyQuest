import { describe, expect, test } from "vitest";
import { parseKnowledge } from "./parser.mjs";

describe("knowledge parser", () => {
  test("uses explicit PRM chapter id instead of guessing C1", () => {
    const input = `# Concept: CurvedAnimation and animation curves\n\n**ID:** \`PRM393-ANIM-CURVES\`  \n**Chapter:** Animations (\`PRM393-CH-ANIMATION\`)  \n**Topic:** Curves\n\n## Định nghĩa / ý cốt lõi từ source\n- CurvedAnimation áp dụng đường cong phi tuyến.`;
    const [knowledge] = parseKnowledge(input, { id:"prm393", chapterPrefix:"PRM393" });
    expect(knowledge.chapterId).toBe("PRM393-CH-ANIMATION");
    expect(knowledge.title).toBe("CurvedAnimation and animation curves");
  });

  test("keeps up to 12 theory bullets, separates traps cleanly, and skips metadata sections", () => {
    const input = `## Hàng hóa và giá trị
**ID:** \`MLN122-C2-01\`

### Kiến thức cốt lõi rút từ nguồn
- Ý 1 về giá trị sử dụng.
- Ý 2 về giá trị trao đổi.
- Ý 3 về lao động cụ thể.
- Ý 4 về lao động trừu tượng.
- Ý 5 về lượng giá trị hàng hóa.
- Ý 6 về năng suất lao động.
- Ý 7 về cường độ lao động.

### Bẫy / điểm dễ nhầm
- Dễ nhầm tăng năng suất với tăng cường độ lao động.
- Dễ nhầm lao động cụ thể với lao động trừu tượng.

### Từ khóa phải nhớ
- hàng hóa, giá trị

### Các câu hỏi tiêu biểu
- Câu Q001 hỏi về giá trị thặng dư.`;

    const [knowledge] = parseKnowledge(input, { id: "mln122", chapterPrefix: "MLN122" });
    expect(knowledge.summary).toHaveLength(7);
    expect(knowledge.traps).toEqual([
      "Dễ nhầm tăng năng suất với tăng cường độ lao động.",
      "Dễ nhầm lao động cụ thể với lao động trừu tượng.",
    ]);
    expect(knowledge.summary.some((s) => s.includes("hàng hóa, giá trị"))).toBe(false);
    expect(knowledge.summary.some((s) => s.includes("Q001"))).toBe(false);
  });
});
