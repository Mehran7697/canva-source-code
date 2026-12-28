// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useStoryReporting, type StoryReporting } from "@/components/use-story-reporting";
import { createStoryPoster } from "@/lib/design/story-poster";

it("submits only four option indices when the published story result is reached", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetcher = vi.fn(async () => new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetcher);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const doc = createStoryPoster();
  const resultPage = doc.pages.findIndex(page => page.id === doc.storyPoster!.pageId);
  const entries = Object.fromEntries(doc.storyPoster!.questionIds.map(id => {
    const field = doc.posterFields!.find(field => field.id === id);
    if (field?.kind !== "choice") throw Error("Missing test choice");
    return [id, field.options[0]];
  }));
  entries.notAQuestion = "never sent";
  const reporting = { token: "A".repeat(32), revision: 3 };
  const Probe = (p: { config?: StoryReporting; page: number; values: Record<string, string> }) => {
    useStoryReporting(p.config, doc, p.page, p.values);
    return null;
  };
  const draw = (config: StoryReporting | undefined, page: number, values = entries) =>
    act(async () => root.render(createElement(Probe, { config, page, values })));
  try {
    await draw(undefined, resultPage);
    await draw(reporting, 0);
    await draw(reporting, resultPage, {});
    expect(fetcher).not.toHaveBeenCalled();
    await draw(reporting, resultPage);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/shared/" + reporting.token + "/story-output");
    expect(JSON.parse(String(options.body))).toEqual({ id: expect.any(String), revision: 3, choices: [0, 0, 0, 0] });
    await draw(reporting, 0);
    await draw(reporting, resultPage);
    expect(fetcher).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
