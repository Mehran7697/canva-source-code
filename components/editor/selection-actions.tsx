"use client";

import { Braces, Copy, Ellipsis, Layers2, Lock, Trash2, Unlock } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentProps, type FormEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover } from "@/components/ui/popover";
import { formatNumber } from "@/lib/i18n";
import { templateFields } from "@/lib/design/csv";
import { useEditor } from "./editor-context";
import { PosterFieldBinding } from "./poster-field-binding";

const WIDTH = 216;
const HEIGHT = 40;
const EDGE = 8;
const TOP_CLEARANCE = 48;
const BOTTOM_CLEARANCE = 12;

type Position = { left: number; top: number };

function SelectionActionButton({ label, edge, ...props }: ComponentProps<typeof IconButton> & { edge?: "start" | "end" }) {
  const tooltipAnchor = edge === "start" ? "inset-s-0" : edge === "end" ? "inset-e-0" : "left-1/2 -translate-x-1/2";
  return (
    <div className="group/action relative">
      <IconButton {...props} label={label} title={undefined}
        className={`peer focus-visible:outline-2 focus-visible:outline-brand-600 ${props.className ?? ""}`} />
      <span aria-hidden="true"
        className={`pointer-events-none invisible absolute bottom-full z-10 mb-1.5 w-max max-w-36 rounded-md bg-ink-900 px-2 py-1 text-center text-xs font-medium text-white group-hover/action:visible peer-focus-visible:visible ${tooltipAnchor}`}>
        {label}
      </span>
    </div>
  );
}

function VariableForm({ layerId, currentText, onApply }: {
  layerId: string;
  currentText: string;
  onApply: () => void;
}) {
  const { engine } = useEditor();
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsId = useId();
  const [name, setName] = useState(() => /^\{\{\s*([^{}]+?)\s*\}\}$/.exec(currentText.trim())?.[1].trim() ?? "");
  const [fields] = useState(() => templateFields(engine.toDoc()));
  const [error, setError] = useState("");
  const field = name.trim();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!field) return;
    if (/[{}\r\n]/.test(field)) {
      setError("نام را بدون آکولاد و در یک خط وارد کن.");
      return;
    }
    if (!engine.setSelectedTextContent(layerId, `{{${field}}}`)) {
      setError("یک لایهٔ متن بدون قفل انتخاب کن و دوباره امتحان کن.");
      return;
    }
    onApply();
  }

  return (
    <form className="w-56 space-y-3" onSubmit={apply}>
      <label className="block text-sm font-medium text-ink-700">
        نام متغیر
        <Input
          ref={inputRef}
          className="mt-1"
          dir="auto"
          placeholder="student_name"
          list={suggestionsId}
          value={name}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
        />
      </label>
      <datalist id={suggestionsId}>
        {fields.map((field) => <option key={field} value={field} />)}
      </datalist>
      <p className="text-xs text-ink-500">Replaces this layer’s text with a variable for Bulk create.</p>
      {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={!field}>تنظیم متغیر</Button>
    </form>
  );
}

export function SelectionActions({ workspaceRef, onManageVariables, onTogglePosition, positionOpen, focused=false, onDelete }: {
  workspaceRef: RefObject<HTMLDivElement | null>;
  onManageVariables: () => void;
  onTogglePosition: () => void;
  positionOpen: boolean;
  focused?: boolean;
  onDelete?: () => void;
}) {
  const { engine, state, notify } = useEditor();
  const variableTrigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [duplicating, setDuplicating] = useState(false);

  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const canvas = engine.canvas;
    const upperCanvas = canvas.upperCanvasEl;
    let transforming = false;
    let lastPosition: Position | null = null;
    function publishPosition(next: Position | null) {
      if (lastPosition?.left === next?.left && lastPosition?.top === next?.top) return;
      lastPosition = next;
      setPosition(next);
    }
    function beginTransform() {
      if (transforming) return;
      transforming = true;
      publishPosition(null);
    }
    function endTransform() {
      transforming = false;
      updatePosition();
    }
    function updatePosition() {
      if (!workspace || transforming) return;
      const selection = canvas.getActiveObject();
      if (!selection || engine.isEditingText()) {
        publishPosition(null);
        return;
      }

      const area = workspace.getBoundingClientRect();
      const right = area.left + workspace.clientWidth;
      const bottom = area.top + workspace.clientHeight;
      const surface = upperCanvas.getBoundingClientRect();
      const box = selection.getBoundingRect();
      const [scaleX, , , scaleY, offsetX, offsetY] = canvas.viewportTransform;
      const selectionLeft = surface.left + box.left * scaleX + offsetX;
      const selectionTop = surface.top + box.top * scaleY + offsetY;
      const selectionRight = selectionLeft + box.width * scaleX;
      const selectionBottom = selectionTop + box.height * scaleY;

      if (workspace.clientWidth < WIDTH + 2 * EDGE || workspace.clientHeight < HEIGHT + 2 * EDGE ||
          selectionRight < area.left || selectionLeft > right || selectionBottom < area.top || selectionTop > bottom) {
        publishPosition(null);
        return;
      }

      const center = (Math.max(selectionLeft, area.left) + Math.min(selectionRight, right)) / 2;
      const left = Math.round(Math.max(area.left + EDGE, Math.min(center - WIDTH / 2, right - WIDTH - EDGE)));
      const above = selectionTop - TOP_CLEARANCE - HEIGHT;
      const below = selectionBottom + BOTTOM_CLEARANCE;
      const top = Math.round(above >= area.top + EDGE ? above : Math.min(below, bottom - HEIGHT - EDGE));
      publishPosition({ left, top });
    }

    updatePosition();
    const stopRenderListener = canvas.on("after:render", updatePosition);
    const stopMoving = canvas.on("object:moving", beginTransform);
    const stopScaling = canvas.on("object:scaling", beginTransform);
    const stopRotating = canvas.on("object:rotating", beginTransform);
    const stopResizing = canvas.on("object:resizing", beginTransform);
    const stopMouseUp = canvas.on("mouse:up", endTransform);
    const stopCleared = canvas.on("selection:cleared", endTransform);
    const observer = new ResizeObserver(updatePosition);
    observer.observe(workspace);
    observer.observe(upperCanvas);
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      stopRenderListener();
      stopMoving(); stopScaling(); stopRotating(); stopResizing(); stopMouseUp(); stopCleared();
      observer.disconnect();
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [engine, workspaceRef]);

  const selection = state.selection;
  if (!selection || !position) return null;
  const { locked } = selection;
  const text = selection.text;
  const layerId = !selection.isMulti && !locked ? selection.layerId : undefined;

  async function duplicate() {
    setDuplicating(true);
    try {
      await engine.duplicate();
    } catch (error) {
      notify(error instanceof Error ? error.message : "از عنصر انتخاب‌شده کپی ساخته نشد", "error");
    } finally {
      setDuplicating(false);
    }
  }

  return createPortal(
    <div
        role="group"
        dir="rtl"
      aria-label="عملیات عنصر انتخاب‌شده"
      data-selection-actions=""
      className={`fixed ${focused?"z-[15]":"z-20"} flex items-center justify-between rounded-xl border border-brand-200 bg-white px-2 shadow-pop`}
      style={{ ...position, width: WIDTH, height: HEIGHT }}
      onKeyDown={(event) => {
        if (event.key === " " && event.target instanceof HTMLButtonElement) event.stopPropagation();
      }}
    >
      {layerId ? (
        <Popover
          key={`${state.activePage}:${layerId}`}
          label="اتصال متغیر"
          align="center"
          trigger={({ open, toggle }) => (
            <SelectionActionButton edge="start" ref={variableTrigger} label={selection.posterFieldId ? "ویرایش اتصال متغیر" : "تنظیم متغیر"}
              active={Boolean(selection.posterFieldId)} aria-expanded={open} onClick={toggle}>
              <Braces size={17} />
            </SelectionActionButton>
          )}
        >
          {(close) => {
            const closeAndFocus = () => {
              close();
              variableTrigger.current?.focus();
            };
            return (
              <div className="space-y-3">
                <PosterFieldBinding layerId={layerId} pageId={state.pages[state.activePage]?.id} onClose={closeAndFocus} onManage={onManageVariables} />
                {text && (!focused||(!selection.posterTextBindings?.length&&!selection.posterFieldId&&!selection.clickTarget)) && (
                  <details className="space-y-2 border-t border-ink-200 pt-2">
                    <summary className="cursor-pointer text-xs text-ink-600">متغیر ساخت گروهی</summary>
                    <VariableForm layerId={layerId} currentText={text.content} onApply={closeAndFocus} />
                  </details>
                )}
              </div>
            );
          }}
        </Popover>
      ) : (
        <SelectionActionButton edge="start" label={selection.isMulti ? "برای اتصال متغیر فقط یک عنصر انتخاب کن" : locked ? "برای اتصال متغیر، قفل لایه را باز کن" : "عنصر هنوز آمادهٔ اتصال نیست"} disabled>
          <Braces size={17} />
        </SelectionActionButton>
      )}
      <SelectionActionButton label={locked ? "باز کردن قفل" : "قفل کردن"} active={locked} onClick={() => engine.toggleLock()}>
        {locked ? <Lock size={17} /> : <Unlock size={17} />}
      </SelectionActionButton>
      <SelectionActionButton label="ساخت کپی" onClick={duplicate} disabled={duplicating}>
        <Copy size={17} />
      </SelectionActionButton>
      <SelectionActionButton label="حذف" className="text-danger-600" onClick={onDelete??(()=>engine.deleteSelection())} disabled={locked}>
        <Trash2 size={17} />
      </SelectionActionButton>
      <SelectionActionButton label="موقعیت" aria-expanded={positionOpen}
        aria-controls={positionOpen ? "editor-position-panel" : undefined} onClick={onTogglePosition}
        className={positionOpen ? "bg-brand-100 text-brand-800 ring-1 ring-brand-400 shadow-[0_2px_8px_rgba(124,58,237,0.28)]" : ""}>
        <Layers2 size={17} aria-hidden="true" />
      </SelectionActionButton>
      <Popover
        label="عملیات بیشتر"
        align="center"
        trigger={({ open, toggle }) => (
          <SelectionActionButton edge="end" label="عملیات بیشتر" aria-expanded={open} onClick={toggle} disabled={locked}>
            <Ellipsis size={18} />
          </SelectionActionButton>
        )}
      >
        {(close) => (
          <div className="grid gap-1">
            {([
              ["front", "انتقال به جلوترین لایه"],
              ["forward", "انتقال یک لایه جلو"],
              ["backward", "انتقال یک لایه عقب"],
              ["back", "انتقال به عقب‌ترین لایه"],
            ] as const).map(([direction, label]) => (
              <Button key={direction} variant="ghost" size="sm" className="justify-start" title={focused&&direction==="forward"?"جلوتر از نزدیک‌ترین المان هم‌پوشان":focused&&direction==="backward"?"عقب‌تر از نزدیک‌ترین المان هم‌پوشان":label} onClick={() => {
                const moved=engine.reorder(direction);
                if(focused){const list=engine.getState().layers.filter(layer=>!layer.background);const i=list.findIndex(layer=>layer.selected);notify(moved?(selection.isMulti?"ترتیب لایه‌ها تغییر کرد.":i>=0?"ترتیب تغییر کرد؛ لایهٔ "+formatNumber(i+1)+" از "+formatNumber(list.length):"ترتیب تغییر کرد."):"لایه در همین سمت به انتها رسیده است.");}
                close();
              }}>
                {label}
              </Button>
            ))}
          </div>
        )}
      </Popover>
    </div>,
    document.body,
  );
}
