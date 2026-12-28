"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { participantBrowserId } from "@/lib/design/participant-counter";

export type ParticipantCounterConfig = { initialCount: number | null; token?: string; revision?: number };

export function useParticipantCounter(config?: ParticipantCounterConfig) {
  const [count, setCount] = useState<number | null>(config?.initialCount ?? null);
  const completed = useRef(new Set<string>());
  const pending = useRef(new Set<string>());
  const token = config?.token, revision = config?.revision;
  const endpoint = token ? "/api/shared/" + encodeURIComponent(token) + "/participant-count" : "";
  const update = useCallback((data: unknown) => {
    const n = (data as {count?: unknown})?.count;
    if (typeof n === "number" && Number.isSafeInteger(n) && n >= 0) setCount(prev => Math.max(prev ?? 0, n));
  }, []);
  useEffect(() => {
    if (!endpoint) return;
    let active = true;
    async function refresh() {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch(endpoint, {cache:"no-store"});
        if (response.ok && active) update(await response.json());
      } catch { /* retain last verified count */ }
    }
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {active = false; clearInterval(timer); window.removeEventListener("focus", refresh);};
  }, [endpoint,update]);
  const register = useCallback(async (pageId: string) => {
    if (!endpoint || !token || revision === undefined || !globalThis.crypto?.randomUUID || completed.current.has(token) || pending.current.has(token)) return;
    let browserId: string | null;
    try { browserId = participantBrowserId(window.localStorage, token, () => crypto.randomUUID()); } catch { return; }
    if (!browserId) return;
    pending.current.add(token);
    try {
      const response = await fetch(endpoint, {method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({browserId,revision,pageId}), cache:"no-store", keepalive:true});
      if (response.ok) { update(await response.json()); completed.current.add(token); }
    } catch { /* rendering/download must not fail because the count is unavailable */ }
    finally { pending.current.delete(token); }
  }, [endpoint,token,revision,update]);
  return {count,register};
}
