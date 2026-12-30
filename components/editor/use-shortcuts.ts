"use client";

import { useEffect, useRef } from "react";
import type { EditorEngine } from "./engine";
import { LINES, SHAPES, TEXT_PRESETS } from "./elements";

type Handlers = {
  save: () => void;
  fit: () => void;
  zoom: (factor: number) => void;
  showShortcuts: () => void;
  setPanning: (on: boolean) => void;
  removeFocused?: () => void;
};

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  if (t.tagName === "TEXTAREA") return !t.matches('textarea[data-fabric="textarea"]');
  return t.tagName === "INPUT" || t.tagName === "SELECT";
}

/** Global editor keyboard shortcuts. Copy/cut/paste are handled via clipboard events. */
export function useShortcuts(engine: EditorEngine | null, handlers: Handlers, focused=false): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });
  useEffect(() => {
    if (!engine) return;
    const h = {
      save: () => ref.current.save(),
      fit: () => ref.current.fit(),
      zoom: (f: number) => ref.current.zoom(f),
      showShortcuts: () => ref.current.showShortcuts(),
      setPanning: (on: boolean) => ref.current.setPanning(on),
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if(focused){
        if(e.defaultPrevented||e.isComposing||document.querySelector("dialog[open], [data-focused-busy=true]"))return;
        const mod=e.ctrlKey||e.metaKey;
        const key=/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
        if(mod&&!e.altKey&&key==="s"){
          e.preventDefault();
          if(isTypingTarget(e.target)&&e.target instanceof HTMLElement)e.target.blur();
          if(engine.isEditingText())engine.finishTextEditing();
          h.save();return;
        }
        if(isTypingTarget(e.target)||e.target instanceof Element&&e.target.closest('[role="dialog"],[role="menu"],[role="listbox"]'))return;
        const sel=engine.getState().selection;
        const act=(fn:()=>unknown)=>{e.preventDefault();if(!e.repeat)void fn()};
        if(engine.isEditingText()){
          // Fabric receives typing, deletion, selection and clipboard keystrokes.
          // Only explicit formatting/history shortcuts leave text editing.
          if(mod&&!e.altKey&&sel?.text){
            const text=sel.text;
            if(key==="z"||key==="y")return act(()=>{const redo=key==="y"||e.shiftKey;engine.finishTextEditing();return redo?engine.redo():engine.undo()});
            if(!e.shiftKey&&key==="b")return act(()=>engine.updateText({fontWeight:text.fontWeight==="bold"||Number(text.fontWeight)>=600?"normal":"bold"}));
            if(!e.shiftKey&&key==="i")return act(()=>engine.updateText({fontStyle:text.fontStyle==="italic"?"normal":"italic"}));
            if(!e.shiftKey&&key==="u")return act(()=>engine.updateText({underline:!text.underline}));
            const align={l:"left",e:"center",r:"right",j:"justify"} as const;
            if(!e.shiftKey&&key in align)return act(()=>engine.updateText({textAlign:align[key as keyof typeof align]}));
            if(e.shiftKey&&(e.code==="Comma"||e.code==="Period"))return act(()=>engine.updateText({fontSize:Math.max(4,Math.min(800,text.fontSize+(e.code==="Period"?1:-1)))}));
          }
          if(e.key==="Escape")return act(()=>engine.finishTextEditing());
          return;
        }
        if(mod&&!e.altKey){
          if(key==="z")return act(()=>e.shiftKey?engine.redo():engine.undo());
          if(key==="y"&&!e.shiftKey)return act(()=>engine.redo());
          if(key==="a"&&!e.shiftKey)return act(()=>engine.selectAll());
          if(key==="d"&&!e.shiftKey&&sel&&!sel.locked)return act(()=>engine.duplicate());
          if(key==="l"&&e.shiftKey&&sel)return act(()=>engine.toggleLock());
          if(key==="g"&&sel&&!sel.locked){if(e.shiftKey&&sel.isGroup&&!sel.posterFieldId&&!sel.elementKind)return act(()=>engine.ungroup());if(!e.shiftKey&&sel.canGroup)return act(()=>engine.group());}
          if(sel&&!sel.locked){
            if(e.code==="BracketRight")return act(()=>engine.reorder(e.shiftKey?"front":"forward"));
            if(e.code==="BracketLeft")return act(()=>engine.reorder(e.shiftKey?"back":"backward"));
            const text=sel.text;
            if(text&&!e.shiftKey){
              if(key==="b")return act(()=>engine.updateText({fontWeight:text.fontWeight==="bold"||Number(text.fontWeight)>=600?"normal":"bold"}));
              if(key==="i")return act(()=>engine.updateText({fontStyle:text.fontStyle==="italic"?"normal":"italic"}));
              if(key==="u")return act(()=>engine.updateText({underline:!text.underline}));
              const align={l:"left",e:"center",r:"right",j:"justify"} as const;
              if(key in align)return act(()=>engine.updateText({textAlign:align[key as keyof typeof align]}));
            }
            if(text&&e.shiftKey&&(e.code==="Comma"||e.code==="Period"))return act(()=>engine.updateText({fontSize:Math.max(4,Math.min(800,text.fontSize+(e.code==="Period"?1:-1)))}));
          }
          return;
        }
        if(mod||e.altKey)return;
        if(e.key==="?")return act(()=>h.showShortcuts());
        if(e.key==="Escape"&&sel)return act(()=>engine.deselect());
        if(e.target instanceof Element&&e.target.closest('button,[role="tablist"],[role="slider"],[role="spinbutton"],[role="combobox"]'))return;
        if(e.key==="PageUp"||e.key==="PageDown"){
          const i=engine.activeIndex+(e.key==="PageUp"?-1:1);
          if(i>=0&&i<engine.getState().pages.length)return act(()=>engine.gotoPage(i));
        }
        if(sel&&!sel.locked&&(e.key==="Delete"||e.key==="Backspace"))return act(()=>ref.current.removeFocused?.());
        return;
      }
      if (e.defaultPrevented || e.isComposing || isTypingTarget(e.target) || document.querySelector("dialog[open]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const editing = engine.isEditingText();

      // The key value follows the keyboard language (e.g. Persian), the code does not.
      if (mod && !e.altKey) {
        const historyKey = key === "z" || key === "y" ? key : e.code === "KeyZ" ? "z" : e.code === "KeyY" ? "y" : null;
        if (historyKey === "z" || (historyKey === "y" && !e.shiftKey)) {
          e.preventDefault();
          if (e.repeat) return;
          if (historyKey === "y" || e.shiftKey) void engine.redo();
          else void engine.undo();
          return;
        }
      }

      if (mod && key === "s") {
        e.preventDefault();
        h.save();
        return;
      }
      if (editing) {
        // Apart from save and history, only text-style shortcuts apply here.
        const sel = engine.getState().selection?.text;
        if (mod && sel && (key === "b" || key === "i" || key === "u")) {
          e.preventDefault();
          if (key === "b") void engine.updateText({ fontWeight: sel.fontWeight === "bold" ? "normal" : "bold" });
          if (key === "i") void engine.updateText({ fontStyle: sel.fontStyle === "italic" ? "normal" : "italic" });
          if (key === "u") void engine.updateText({ underline: !sel.underline });
        }
        return;
      }

      const { width, height } = engine.size;
      const run = (fn: () => unknown) => {
        e.preventDefault();
        void fn();
      };

      if (mod) {
        if (key === "d") return run(() => engine.duplicate());
        if (key === "a") return run(() => engine.selectAll());
        if (key === "g" && e.shiftKey) return run(() => engine.ungroup());
        if (key === "g") return run(() => engine.group());
        if (key === "l" && e.shiftKey) return run(() => engine.toggleLock());
        if (e.key === "]" || e.code === "BracketRight") return run(() => engine.reorder(e.shiftKey ? "front" : "forward"));
        if (e.key === "[" || e.code === "BracketLeft") return run(() => engine.reorder(e.shiftKey ? "back" : "backward"));
        if (key === "=" || key === "+") return run(() => h.zoom(1.25));
        if (key === "-") return run(() => h.zoom(0.8));
        if (key === "0") return run(() => h.fit());
        const sel = engine.getState().selection?.text;
        if (sel && key === "b") return run(() => engine.updateText({ fontWeight: sel.fontWeight === "bold" ? "normal" : "bold" }));
        if (sel && key === "i") return run(() => engine.updateText({ fontStyle: sel.fontStyle === "italic" ? "normal" : "italic" }));
        if (sel && key === "u") return run(() => engine.updateText({ underline: !sel.underline }));
        return;
      }

      if (e.key === " " && !e.repeat) return run(() => h.setPanning(true));
      if (e.key === "Delete" || e.key === "Backspace") return run(() => engine.deleteSelection());
      if (e.key === "Escape") return run(() => engine.deselect());
      if (e.key === "?") return run(() => h.showShortcuts());
      if (e.key === "PageDown") return run(() => engine.gotoPage(engine.activeIndex + 1));
      if (e.key === "PageUp") return run(() => engine.gotoPage(engine.activeIndex - 1));
      // DOM key values are always ArrowLeft/Right/Up/Down, even in a Persian UI.
      const step = e.shiftKey ? 20 : 2;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      if (!e.altKey && (dx || dy)) {
        // Leave arrow navigation to controls such as tab lists and menus when focused.
        if (e.target instanceof Element && e.target.closest('[role="tablist"], [role="menu"], [role="listbox"], [role="slider"], [role="spinbutton"], [role="combobox"]')) return;
        const selection = engine.getState().selection;
        if (!selection || selection.locked) return;
        return run(() => engine.nudge(dx, dy));
      }
      if (e.altKey) return;
      if (key === "t") return run(() => engine.addSerialized([TEXT_PRESETS[2].build(width, height)]));
      if (key === "r") return run(() => engine.addSerialized([SHAPES[0].build(width, height)]));
      if (key === "c") return run(() => engine.addSerialized([SHAPES[2].build(width, height)]));
      if (key === "l") return run(() => engine.addSerialized([LINES[0].build(width, height)]));
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") h.setPanning(false);
    };
    const onBlur = () => h.setPanning(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [engine,focused]);
}
