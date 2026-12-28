import { expect, it } from "vitest";
import { storyReportCaption } from "@/lib/design/story-report-caption";

it("shows only a stable output code and Tehran time", () => {
  const stamp = Date.UTC(2026, 11, 21, 7, 26);
  expect(storyReportCaption("35fd4271-64eb-4bc8-a1e6-58134dfdcecc", stamp)).toEqual({
    code: "CS-35FD427164EB",
    registeredAt: expect.stringContaining("۱۰:۵۶"),
  });
  expect(storyReportCaption("c58b73fb-175b-4513-b9a2-ce39a6606cb4", stamp).code).toBe("CS-C58B73FB175B");
});
