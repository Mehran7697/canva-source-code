// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { EditorEngine } from "@/components/editor/engine";
import { useShortcuts } from "@/components/editor/use-shortcuts";

it("handles history keys across keyboard layouts without hijacking normal typing", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const undo = vi.fn();
  const redo = vi.fn();
  const isEditingText = vi.fn(() => false);
  const engine = { undo, redo, isEditingText, getState: () => ({ selection: null }), size: { width: 100, height: 100 } } as unknown as EditorEngine;
  const handlers = { save: vi.fn(), fit: vi.fn(), zoom: vi.fn(), showShortcuts: vi.fn(), setPanning: vi.fn() };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  const ShortcutHarness = () => { useShortcuts(engine, handlers); return null; };
  function press(key: string, code: string, init?: KeyboardEventInit, target: EventTarget = host) {
    return target.dispatchEvent(new KeyboardEvent("keydown", { key, code, ctrlKey: true, cancelable: true, bubbles: true, ...init }));
  }
  try {
    await act(async () => root.render(createElement(ShortcutHarness)));
    expect(press("z", "")).toBe(false);
    expect(press("z", "KeyY")).toBe(false);
    expect(press("ظ", "KeyZ")).toBe(false);
    expect(press("ظ", "KeyZ", { shiftKey: true })).toBe(false);
    expect(press("غ", "KeyY")).toBe(false);

    const editorText = host.appendChild(document.createElement("textarea"));
    editorText.dataset.fabric = "textarea";
    isEditingText.mockReturnValue(true);
    expect(press("ظ", "KeyZ", {}, editorText)).toBe(false);
    expect(press("z", "KeyZ", {}, host.appendChild(document.createElement("textarea")))).toBe(true);
    expect(press("z", "KeyZ", {}, host.appendChild(document.createElement("input")))).toBe(true);
    expect(press("ظ", "KeyZ", { isComposing: true })).toBe(true);
    expect(press("ظ", "KeyZ", { repeat: true })).toBe(false);
    expect(press("ظ", "KeyZ", { altKey: true })).toBe(true);
    expect(undo).toHaveBeenCalledTimes(4);
    expect(redo).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("moves the selection in physical arrow directions, with Shift acceleration and input safeguards", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const nudge = vi.fn();
  const isEditingText = vi.fn(() => false);
  let selection: { locked: boolean } | null = { locked: false };
  const engine = { nudge, isEditingText, getState: () => ({ selection }), size: { width: 100, height: 100 } } as unknown as EditorEngine;
  const handlers = { save: vi.fn(), fit: vi.fn(), zoom: vi.fn(), showShortcuts: vi.fn(), setPanning: vi.fn() };
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const ShortcutHarness = () => { useShortcuts(engine, handlers); return null; };
  const press = (key: string, init?: KeyboardEventInit, target: EventTarget = host) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...init }));
  const input = document.body.appendChild(document.createElement("input"));
  const tabs = document.body.appendChild(document.createElement("div"));
  tabs.setAttribute("role", "tablist");
  try {
    await act(async () => root.render(createElement(ShortcutHarness)));
    expect(press("ArrowLeft")).toBe(false);
    expect(press("ArrowRight", { repeat: true })).toBe(false);
    expect(press("ArrowUp")).toBe(false);
    expect(press("ArrowDown", { shiftKey: true })).toBe(false);
    expect(press("ArrowLeft", { shiftKey: true })).toBe(false);
    expect(press("ArrowRight", {}, input)).toBe(true);
    expect(press("ArrowRight", {}, tabs)).toBe(true);
    expect(press("ArrowLeft", { altKey: true })).toBe(true);
    expect(press("ArrowLeft", { ctrlKey: true })).toBe(true);
    expect(press("ArrowLeft", { isComposing: true })).toBe(true);
    isEditingText.mockReturnValue(true);
    expect(press("ArrowLeft")).toBe(true);
    isEditingText.mockReturnValue(false);
    selection = { locked: true };
    expect(press("ArrowLeft")).toBe(true);
    selection = null;
    expect(press("ArrowLeft")).toBe(true);
    expect(nudge.mock.calls).toEqual([[-2, 0], [2, 0], [0, -2], [0, 20], [-20, 0]]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    tabs.remove();
    input.remove();
    vi.unstubAllGlobals();
  }
});
