"use client";

import { createContext, useContext } from "react";
import type { EditorEngine, EngineState } from "./engine";

export type EditorContextValue = {
  engine: EditorEngine;
  state: EngineState;
  designId: string;
  notify: (message: string, tone?: "info" | "error") => void;
};

export const EditorContext = createContext<EditorContextValue | null>(null);

export function useEditor(): EditorContextValue {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useEditor must be used inside the editor");
  return ctx;
}

/** A tab kept open through a development update can still be using the old engine. */
export function posterBindingIssue(result: unknown): string | undefined {
  if (result === false) return "اتصال ذخیره نشد. پس از ذخیرهٔ طرح، صفحهٔ ویرایشگر را تازه‌سازی کن و دوباره امتحان کن.";
  return typeof result === "string" ? result : undefined;
}
