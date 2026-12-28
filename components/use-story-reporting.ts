"use client";

import { useEffect, useMemo, useRef } from "react";
import type { DesignDoc } from "@/lib/design/types";

export type StoryReporting = { token: string; revision: number };

export function useStoryReporting(reporting: StoryReporting | undefined, doc: DesignDoc, page: number, entries: Record<string, string>) {
  const submitted = useRef(new Map<string, { id: string; tries: number; inFlight: boolean; done: boolean }>());
  const result = useMemo(() => {
    const story = doc.storyPoster;
    if (!reporting || !story || doc.pages[page]?.id !== story.pageId) return "";
    const indices = story.questionIds.map(id => {
      const field = doc.posterFields?.find(field => field.id === id);
      return field?.kind === "choice" && field.options.length === 4 ? field.options.indexOf(entries[id]) : -1;
    });
    return indices.length === 4 && indices.every(index => index >= 0) ? indices.join(",") : "";
  }, [reporting, doc, page, entries]);

  useEffect(() => {
    if (!reporting || !result || !globalThis.crypto?.randomUUID) return;
    const { token, revision } = reporting;
    const key = token + ":" + revision + ":" + result;
    let entry = submitted.current.get(key);
    if (!entry) {
      entry = { id: crypto.randomUUID(), tries: 0, inFlight: false, done: false };
      submitted.current.set(key, entry);
    }
    const task = entry;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function send() {
      if (stopped || task.done || task.inFlight || task.tries >= 3) return;
      task.inFlight = true;
      task.tries++;
      void fetch(`/api/shared/${encodeURIComponent(token)}/story-output`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: task.id, revision, choices: result.split(",").map(Number) }),
        cache: "no-store",
        keepalive: true,
      }).then(response => {
        if (response.ok || (response.status < 500 && response.status !== 429)) task.done = true;
      }).catch(() => undefined).finally(() => {
        task.inFlight = false;
        if (!stopped && !task.done && task.tries < 3) timer = setTimeout(send, task.tries * 1500);
      });
    }
    send();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [reporting, result]);
}
