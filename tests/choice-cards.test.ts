import { expect, it } from "vitest";
import { choiceCardLayout } from "@/lib/design/choice-cards";
it("fits eight options in the same four rows as four options on a wide frame", () => {
  const four = choiceCardLayout(692,280,Array(4).fill("گزینه"));
  const eight = choiceCardLayout(692,280,Array(8).fill("گزینه"));
  expect(four.columns).toBe(1);expect(eight.columns).toBe(2);expect(eight.rows).toBe(4);
  expect(eight.cellHeight).toBeCloseTo(four.cellHeight);
  expect(eight.cellWidth * 2 + eight.gap + 2 * eight.padding).toBeCloseTo(692);
  expect(eight.cellHeight * 4 + 3 * eight.gap + 2 * eight.padding).toBeCloseTo(280);
});
it("handles small, tall and long-answer frames", () => {
  const long = choiceCardLayout(692,280,Array(8).fill("این گزینه طولانی است و باید در فضای خودش قرار بگیرد"));
  const short = choiceCardLayout(692,280,Array(8).fill("بله"));
  expect(long.fontSize).toBeLessThan(short.fontSize);
  const tall=choiceCardLayout(120,400,Array(8).fill("گزینه"));
  expect(tall.columns).toBe(1);expect(tall.rows).toBe(8);
  expect(tall.fontSize).toBeGreaterThan(0);
  expect(choiceCardLayout(692,280,Array(8).fill("گزینه"),false).columns).toBe(1);
});
