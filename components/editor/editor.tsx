"use client";

import {
  Braces,
  Check,
  CircleAlert,
  CloudUpload,
  FileSpreadsheet,
  Download,
  Eye,
  History,
  Home,
  Keyboard,
  LayoutTemplate,
  PaintBucket,
  Palette,
  Sparkles,
  Redo2,
  Scaling,
  Share2,
  Shapes,
  Type,
  Undo2,
  Upload as UploadIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiError } from "@/lib/api-client";
import type { DesignDoc } from "@/lib/design/types";
import { Button, IconButton } from "@/components/ui/button";
import { Spinner } from "@/components/ui/input";
import { ContextToolbar } from "./context-toolbar";
import { DownloadDialog, ResizeDialog, ShareDialog, ShortcutsDialog } from "./dialogs";
import { EditorContext, type EditorContextValue } from "./editor-context";
import { isPosterShare } from "@/lib/design/navigation";
import { ELEMENT_CATEGORIES, TEXT_PRESETS } from "./elements";
import { findCatalogIcon } from "./icon-catalog";
import { EditorEngine, type EngineState } from "./engine";
import { renderThumbnail } from "./fabric-setup";
import { AiPanel, BackgroundPanel, BrandKitPanel, DRAG_MIME, ElementsPanel, HistoryPanel, TemplatesPanel, TextPanel, UploadsPanel, type DragPayload } from "./panels";
import { hasPageTransitions } from "@/lib/design/page-transitions";
import { isGuidedEvent } from "@/lib/design/guided-event";
import { PageStrip } from "./page-strip";
import { FocusedCampaign } from "./focused-campaign";
import { removeFocusedElement } from "./focused-layout-canvas";
import { Dialog } from "@/components/ui/dialog";
import { Popover } from "@/components/ui/popover";
import { PositionPanel } from "./position-panel";
import { SelectionActions } from "./selection-actions";
import { SelectionInspector } from "./selection-inspector";
import { useShortcuts } from "./use-shortcuts";
import { VariablesPanel } from "./variables-panel";
import { uploadImage } from "./uploads";
import { text as textBuilder } from "@/lib/design/builders";

export type EditorDesign = { id: string; title: string; doc: DesignDoc; shareToken: string | null; revision: number; publicPublishing?: boolean; canPublish?: boolean };

const BulkPanel = dynamic(() => import("./bulk-panel").then((module) => module.BulkPanel));

type PanelId = "templates" | "variables" | "elements" | "text" | "uploads" | "bulk" | "brand" | "ai" | "background" | "position" | "history";

const PANELS: { id: PanelId; label: string; icon: typeof Shapes }[] = [
  { id: "templates", label: "قالب‌ها", icon: LayoutTemplate },
  { id: "variables", label: "متغیرها", icon: Braces },
  { id: "elements", label: "عناصر", icon: Shapes },
  { id: "text", label: "متن", icon: Type },
  { id: "uploads", label: "بارگذاری‌ها", icon: UploadIcon },
  { id: "bulk", label: "ساخت گروهی", icon: FileSpreadsheet },
  { id: "brand", label: "هویت بصری برند", icon: Palette },
  { id: "ai", label: "استودیوی هوش مصنوعی", icon: Sparkles },
  { id: "background", label: "پس‌زمینه", icon: PaintBucket },
  { id: "history", label: "تاریخچه", icon: History },
];

type SaveStatus = "saved" | "saving" | "unsaved" | "error" | "conflict";
type Toast = { id: number; message: string; tone: "info" | "error" };

const CLIPBOARD_MARKER = "lumio-clipboard:";

const EMPTY_STATE: EngineState = {
  ready: false,
  width: 1,
  height: 1,
  zoom: 1,
  activePage: 0,
  pages: [],
  selection: null,
  posterFields: [],
  layers: [],
  canUndo: false,
  canRedo: false,
  revision: 0,
};

export function Editor({ design }: { design: EditorDesign }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<EditorEngine | null>(null);
  const [title, setTitle] = useState(design.title);
  const [panel, setPanel] = useState<PanelId | null>("templates");
  const guidedDesign = isGuidedEvent(design.doc.pages);
  const focusedMode = guidedDesign;
  const [campaignHeader,setCampaignHeader]=useState<HTMLDivElement|null>(null);
  const [dialog, setDialog] = useState<"download" | "share" | "resize" | "shortcuts" | "bulk" | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [panning, setPanning] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [participants, setParticipants] = useState<{ id: string; name: string }[]>([]);

  const notify = useCallback((message: string, tone: "info" | "error" = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3000);
  }, []);

  // ------------------------------------------------------------ autosave
  const save = useRef({
    dirty: false,
    saving: false,
    failures: 0,
    conflict: false,
    // Server version our edits build on; sent with each save so stale tabs can't overwrite newer work.
    base: design.revision,
    timer: 0 as unknown as ReturnType<typeof setTimeout>,
  });
  const engineRef = useRef<EditorEngine | null>(null);
  const savedTitle = useRef(design.title);
  const saveNowRef = useRef<() => Promise<boolean>>(async () => false);

  const saveNow = useCallback(async (): Promise<boolean> => {
    const s = save.current;
    const eng = engineRef.current;
    clearTimeout(s.timer);
    if (!eng || s.conflict) return false;
    if (s.saving) {
      // A save is in flight; the finally-block reschedules if more changes arrived.
      return new Promise((resolve) => setTimeout(() => resolve(saveNowRef.current()), 300));
    }
    if (!s.dirty) return true;
    s.saving = true;
    s.dirty = false;
    setStatus("saving");
    try {
      const doc = eng.toDoc();
      const thumbnail = await renderThumbnail(doc.pages[0], doc.width, doc.height).catch(() => undefined);
      const res = await api<{ revision: number }>(`/api/designs/${design.id}`, {
        method: "PATCH",
        json: { doc, thumbnail, baseRevision: s.base },
      });
      s.base = res.revision;
      s.failures = 0;
      setStatus(s.dirty ? "unsaved" : "saved");
      return true;
    } catch (err) {
      s.dirty = true;
      if (err instanceof ApiError && err.status === 409) {
        s.conflict = true;
        setStatus("conflict");
        return false;
      }
      s.failures++;
      setStatus("error");
      if (s.failures === 1) notify(err instanceof Error ? `Couldn't save: ${err.message}` : "ذخیره نشد", "error");
      return false;
    } finally {
      s.saving = false;
      // Back off while the server is unreachable.
      if (s.dirty) s.timer = setTimeout(() => void saveNowRef.current(), s.failures ? Math.min(30_000, 2000 * 2 ** s.failures) : 1500);
    }
  }, [design.id, notify]);

  useEffect(() => {
    saveNowRef.current = saveNow;
  }, [saveNow]);

  const onDocChange = useCallback(() => {
    const s = save.current;
    s.dirty = true;
    setStatus((st) => (st === "saving" ? st : "unsaved"));
    clearTimeout(s.timer);
    s.timer = setTimeout(() => void saveNow(), 1200);
  }, [saveNow]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save.current.dirty || save.current.saving) e.preventDefault();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden" && save.current.dirty) void saveNow();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [saveNow]);

  useEffect(() => {
    let active = true;
    let polling = false;
    const poll = async () => {
      if (!active || polling || document.visibilityState === "hidden" || !engineRef.current) return;
      polling = true;
      try {
        const status = await api<{ revision: number; title: string; participants: { id: string; name: string }[] }>(`/api/designs/${design.id}/presence`, { method: "POST" });
        if (!active) return;
        setParticipants(status.participants);
        const current = save.current;
        if (status.revision > current.base && !current.dirty && !current.saving && !current.conflict) {
          const { design: remote } = await api<{ design: EditorDesign }>(`/api/designs/${design.id}`);
          if (active && !current.dirty && !current.saving && remote.revision > current.base && engineRef.current) {
            await engineRef.current.syncRemoteDoc(remote.doc);
            current.base = remote.revision;
            setTitle(remote.title);
            savedTitle.current = remote.title;
            notify("آخرین تغییرات طرح بارگذاری شد");
          }
        } else if (status.title !== savedTitle.current && document.activeElement?.id !== "editor-design-title") {
          setTitle(status.title);
          savedTitle.current = status.title;
        }
      } catch {
        // Autosave reports connectivity errors; presence is best effort.
      } finally {
        polling = false;
      }
    };
    const timer = window.setInterval(() => void poll(), 3000);
    void poll();
    return () => { active = false; clearInterval(timer); };
  }, [design.id, notify]);

  // ------------------------------------------------------------ engine lifecycle
  // Fit and Fill follow workspace size; manual zoom turns both modes off.
  const autoFit = useRef<"fit" | "fill" | null>("fit");
  const fit = useCallback((eng: EditorEngine | null = engineRef.current, mode: "fit" | "fill" = "fit") => {
    const el = scrollRef.current;
    if (!eng || !el || !el.clientWidth || !el.clientHeight) return;
    autoFit.current = mode;
    const inner = el.firstElementChild as HTMLElement | null;
    const pad = inner ? parseFloat(getComputedStyle(inner).paddingLeft) || 0 : 0;
    eng.setZoom(eng.fitZoom(el.clientWidth, el.clientHeight, pad + 8, mode));
    if (mode === "fill") requestAnimationFrame(() => {
      if (autoFit.current !== "fill" || scrollRef.current !== el) return;
      el.scrollTo({ left: (el.scrollWidth - el.clientWidth) / 2, top: (el.scrollHeight - el.clientHeight) / 2 });
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (autoFit.current) fit(engineRef.current, autoFit.current);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const el = document.createElement("canvas");
    host.appendChild(el);
    const eng = new EditorEngine(el, design.doc, () => onDocChange());
    engineRef.current = eng;
    if (process.env.NODE_ENV === "development") (window as unknown as { __lumio?: EditorEngine }).__lumio = eng;
    fit(eng);
    let cancelled = false;
    eng.init().then(() => {
      if (!cancelled) setEngine(eng);
    });
    return () => {
      cancelled = true;
      engineRef.current = null;
      eng.dispose();
      host.replaceChildren();
    };
    // The editor mounts once per design; later doc changes flow through the engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.id]);

  const subscribe = useCallback((cb: () => void) => (engine ? engine.subscribe(cb) : () => undefined), [engine]);
  const state = useSyncExternalStore(subscribe, () => engine?.getState() ?? EMPTY_STATE, () => EMPTY_STATE);
  const positionPanelRef = useRef<HTMLElement>(null);

  // The same canvas is moved back from the focused preview to the professional host.
  useEffect(() => {
    if (focusedMode || !engine) return;
    const frame = requestAnimationFrame(() => fit(engine));
    return () => cancelAnimationFrame(frame);
  }, [focusedMode, engine, fit]);

  useEffect(() => {
    if (panel !== "position" || !engine) return;
    const canvas = engine.canvas;
    const close = () => {
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && positionPanelRef.current?.contains(focused)) focused.blur();
      setPanel((current) => current === "position" ? null : current);
    };
    const closeOnCanvas = canvas.on("mouse:down:before", ({ target }) => {
      if (!target || target !== canvas.getActiveObject()) close();
    });
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || positionPanelRef.current?.contains(event.target) ||
          canvas.upperCanvasEl === event.target || event.target.closest("[data-selection-actions]")) return;
      close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !(event.target instanceof HTMLInputElement)) close();
    };
    document.addEventListener("pointerdown", closeOnOutside, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      closeOnCanvas();
      document.removeEventListener("pointerdown", closeOnOutside, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [engine, panel]);
  useEffect(() => {
    if (panel === "position" && !state.selection) setPanel(null);
  }, [panel, state.selection]);

  // Refit when the design is resized.
  const lastSize = useRef(`${design.doc.width}x${design.doc.height}`);
  useEffect(() => {
    const key = `${state.width}x${state.height}`;
    if (state.ready && key !== lastSize.current) {
      lastSize.current = key;
      fit(engineRef.current, autoFit.current ?? "fit");
    }
  }, [state.width, state.height, state.ready, fit]);

  // ------------------------------------------------------------ title
  async function saveTitle(next: string) {
    const clean = next.trim().slice(0, 120) || "طرح بدون عنوان";
    setTitle(clean);
    if (clean === savedTitle.current) return;
    try {
      await api(`/api/designs/${design.id}`, { method: "PATCH", json: { title: clean } });
      savedTitle.current = clean;
    } catch (err) {
      notify(err instanceof Error ? err.message : "نام تغییر نکرد", "error");
    }
  }

  // ------------------------------------------------------------ zoom & pan
  const zoomAround = useCallback((nextZoom: number, clientX: number, clientY: number) => {
    const eng = engineRef.current;
    const scroller = scrollRef.current;
    const host = hostRef.current;
    if (!eng || !scroller || !host) return;
    autoFit.current = null;
    const before = host.getBoundingClientRect();
    const z = eng.getZoom();
    const sx = (clientX - before.left) / z;
    const sy = (clientY - before.top) / z;
    eng.setZoom(nextZoom);
    requestAnimationFrame(() => {
      const after = host.getBoundingClientRect();
      const nz = eng.getZoom();
      scroller.scrollLeft += after.left - (clientX - sx * nz);
      scroller.scrollTop += after.top - (clientY - sy * nz);
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const eng = engineRef.current;
      if (!eng) return;
      zoomAround(eng.getZoom() * Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  const panStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  // ------------------------------------------------------------ adding content
  const addImageFiles = useCallback(
    async (files: File[], at?: { x: number; y: number }) => {
      const eng = engineRef.current;
      if (!eng) return;
      for (const file of files) {
        try {
          if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
            const { importSvg } = await import("./svg-import");
            await eng.addSerialized(await importSvg(file, eng.size, at));
            notify("SVG imported as editable layers");
            continue;
          }
          const upload = await uploadImage(file);
          await eng.addImage(upload.url, upload.name, at);
        } catch (err) {
          notify(err instanceof Error ? err.message : "بارگذاری انجام نشد", "error");
        }
      }
    },
    [notify],
  );

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDropActive(false);
    const eng = engineRef.current;
    if (!eng) return;
    const at = eng.clientToScene(e.clientX, e.clientY);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/") || f.name.toLowerCase().endsWith(".svg"));
    if (files.length) {
      void addImageFiles(files, at);
      return;
    }
    const raw = e.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    const { width, height } = eng.size;
    if (payload.kind === "image") {
      void eng.addImage(payload.url, payload.name, at).catch(() => notify("تصویر اضافه نشد", "error"));
      return;
    }
    const catalogIcon = payload.kind === "icon" ? findCatalogIcon(payload.id) : undefined;
    if (catalogIcon) {
      void import("./insert-catalog-icon").then(({ insertCatalogIcon }) => insertCatalogIcon(eng, catalogIcon, at))
        .catch(() => notify("آیکون اضافه نشد", "error"));
      return;
    }
    const source = payload.kind === "text" ? TEXT_PRESETS : ELEMENT_CATEGORIES.find((category) => category.id === payload.kind)?.items ?? [];
    const item = source.find((s) => s.id === payload.id);
    if (item) void eng.addSerialized([item.build(width, height)], at);
  }

  // System clipboard: our own copies carry a marker; images upload; plain text becomes a text box.
  useEffect(() => {
    const isFormField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "SELECT"].includes(t.tagName) || (t.tagName === "TEXTAREA" && !t.closest(".canvas-container")));
    const onCopy = (e: ClipboardEvent) => {
      const eng = engineRef.current;
      if (!eng || isFormField(e.target) || eng.isEditingText() || focusedMode&&(document.querySelector("dialog[open]") || !(e.target instanceof Element&&e.target.closest("[data-focused-layout-canvas]")))) return;
      if (eng.copy()) {
        e.preventDefault();
        e.clipboardData?.setData("text/plain", CLIPBOARD_MARKER + Date.now());
        if (e.type === "cut") { if(focusedMode) removeFocusedElement(eng,notify); else eng.deleteSelection(); }
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const eng = engineRef.current;
      if (!eng || isFormField(e.target) || eng.isEditingText() || focusedMode&&(document.querySelector("dialog[open]") || !(e.target instanceof Element&&e.target.closest("[data-focused-layout-canvas]")))) return;
      const data = e.clipboardData;
      if (!data) return;
      const files = Array.from(data.files).filter((f) => f.type.startsWith("image/"));
      const txt = data.getData("text/plain");
      e.preventDefault();
      if (files.length) void addImageFiles(files);
      else if (txt.startsWith(CLIPBOARD_MARKER) || (!txt && eng.hasClipboard())) void eng.paste();
      else if (txt.trim()) {
        const { width, height } = eng.size;
        const fs = Math.max(12, Math.round(Math.min(width, height) * 0.04));
        void eng.addSerialized([textBuilder(width * 0.15, height / 2 - fs / 2, width * 0.7, txt.slice(0, 5000), { fontSize: fs, align: "center" })]);
      }
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [addImageFiles, focusedMode,notify]);

  useShortcuts(engine, {
    save: () => void saveNow(),
    fit: () => fit(),
    zoom: (factor) => {
      const el = scrollRef.current;
      const eng = engineRef.current;
      if (!el || !eng) return;
      const r = el.getBoundingClientRect();
      zoomAround(eng.getZoom() * factor, r.left + r.width / 2, r.top + r.height / 2);
    },
    showShortcuts: () => setDialog("shortcuts"),
    setPanning,
    removeFocused:()=>{if(engine)removeFocusedElement(engine,notify)},
  },focusedMode);

  const ctx = useMemo<EditorContextValue | null>(() => (engine ? { engine, state, designId: design.id, notify } : null), [engine, state, design.id, notify]);

  const statusView = {
    saved: { icon: <Check size={14} />, text: "ذخیره شد" },
    saving: { icon: <Spinner size={12} />, text: "در حال ذخیره…" },
    unsaved: { icon: <CloudUpload size={14} />, text: "تغییرات ذخیره نشده" },
    error: { icon: <CircleAlert size={14} />, text: "Not saved — retrying" },
    conflict: { icon: <CircleAlert size={14} />, text: "از جای دیگری ویرایش شده" },
  }[status];
  const openInteractivePreview = async () => {
    if (!(await saveNow()) || save.current.dirty) {
      notify("قبل از پیش‌نمایش، ذخیرهٔ طرح را کامل کنید.", "error"); return;
    }
    window.location.assign(`/design/${design.id}/preview`);
  };
  const panelLabel = panel === "position" ? "موقعیت" : PANELS.find((item) => item.id === panel)?.label;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ink-100">
      {/* Top bar */}
      <header className={`flex shrink-0 items-center gap-2 bg-gradient-to-r from-brand-700 via-brand-600 to-[#a34bd8] px-2 text-white sm:px-3 ${focusedMode?"min-h-14 flex-wrap py-1 lg:h-14 lg:flex-nowrap lg:py-0":"h-14"}`}>
        <Link href="/dashboard" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white" aria-label="بازگشت به خانه">
          <Home size={18} aria-hidden="true" />
        </Link>
        <input
          id="editor-design-title"
          dir="auto"
          aria-label="عنوان طرح"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={(e) => saveTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          maxLength={120}
          className={`h-9 min-w-0 rounded-md bg-transparent px-2 text-sm font-medium placeholder:text-white/60 hover:bg-white/10 focus:bg-white/15 focus:outline-none ${focusedMode?"w-24 sm:w-40 xl:w-52":"w-32 sm:w-64"}`}
        />
        <span className="hidden items-center gap-1.5 text-xs text-white/80 md:flex" role="status" aria-live="polite">
          {statusView.icon} {statusView.text}
        </span>
        {participants.length > 0 && <span className="hidden truncate text-xs text-white/80 lg:inline" title={participants.map((person) => person.name).join(", ")}>{participants.map((person) => person.name).join(", ")} در حال ویرایش</span>}
        {focusedMode&&<div ref={setCampaignHeader} className="order-last min-w-0 basis-full overflow-hidden lg:order-none lg:flex-1 lg:basis-auto"/>}
        <div className="ms-auto flex shrink-0 items-center gap-1">
          {focusedMode&&<><IconButton label="میان‌برهای صفحه‌کلید (?)" className="text-white hover:bg-white/15" onClick={()=>setDialog("shortcuts")}><Keyboard size={17}/></IconButton>
          <Popover label="عملیات طرح" trigger={({toggle,open})=><button type="button" aria-label="عملیات طرح" aria-expanded={open} title="خروجی و اندازه طرح" onClick={toggle} className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-white hover:bg-white/15"><Download size={16}/><span className="hidden xl:inline">خروجی</span></button>}>{close=><div className="grid w-44 gap-1 text-xs">
            <Button size="sm" variant="ghost" onClick={()=>{close();setDialog("download")}}><Download size={15}/> دانلود طرح</Button>
            {design.canPublish!==false&&<Button size="sm" variant="ghost" onClick={async()=>{close();if(await saveNow())setDialog("share");else notify("ابتدا طرح را ذخیره کن.","error")}}><Share2 size={15}/> اشتراک‌گذاری</Button>}
            <Button size="sm" variant="ghost" onClick={()=>{close();setDialog("resize")}}><Scaling size={15}/> تغییر اندازه</Button>
            <Button size="sm" variant="ghost" onClick={()=>{close();setDialog("bulk")}}><FileSpreadsheet size={15}/> ساخت گروهی</Button>
          </div>}</Popover></>}
          {!focusedMode && ((design.doc.bookFestival || design.doc.storyPoster || isGuidedEvent(state.pages.map(page => page.data)) || hasPageTransitions(state.pages.map(page => page.data)))) && <Button size="sm" variant="glass" aria-label="پیش‌نمایش تعاملی" title="پیش‌نمایش تعاملی" disabled={!engine} onClick={openInteractivePreview}>
            <Eye size={16} /><span className="hidden lg:inline">پیش‌نمایش تعاملی</span>
          </Button>}
          <IconButton label="بازگردانی (Ctrl+Z)" className="text-white hover:bg-white/15 disabled:text-white/40" disabled={!state.canUndo} onClick={() => engine?.undo()}>
            <Undo2 size={17} />
          </IconButton>
          <IconButton label="انجام دوباره (Ctrl+Shift+Z)" className="text-white hover:bg-white/15 disabled:text-white/40" disabled={!state.canRedo} onClick={() => engine?.redo()}>
            <Redo2 size={17} />
          </IconButton>
          {!focusedMode && <><IconButton label="تغییر اندازهٔ طرح" className="hidden text-white hover:bg-white/15 sm:inline-flex" onClick={() => setDialog("resize")} disabled={!engine}>
            <Scaling size={17} />
          </IconButton>
          <IconButton label="میان‌برهای صفحه‌کلید (؟)" className="hidden text-white hover:bg-white/15 sm:inline-flex" onClick={() => setDialog("shortcuts")}>
            <Keyboard size={17} />
          </IconButton>
          {design.canPublish !== false && <Button size="sm" variant="glass" className="ms-1" onClick={async () => {
            if (!(await saveNow())) {
              notify("قبل از اشتراک‌گذاری، تغییرات طرح را ذخیره کن.", "error");
              return;
            }
            setDialog("share");
          }} disabled={!engine}>
            <Share2 size={15} /> <span className="hidden sm:inline">اشتراک‌گذاری</span>
          </Button>}
          <Button size="sm" variant="light" onClick={() => setDialog("download")} disabled={!engine}>
            <Download size={15} /> <span className="hidden sm:inline">دانلود</span>
          </Button></>}
        </div>
      </header>

      {status === "conflict" && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center gap-3 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <CircleAlert size={16} />
          این طرح در پنجره یا تب دیگری تغییر کرده و ویرایش‌های اخیر اینجا ذخیره نشده‌اند.
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              save.current.dirty = false;
              window.location.reload();
            }}
          >
            بارگذاری آخرین نسخه
          </Button>
        </div>
      )}

      {focusedMode && (ctx ? <EditorContext value={ctx}><FocusedCampaign headerHost={campaignHeader} onPreview={openInteractivePreview} onOpenBulk={()=>setDialog("bulk")}/></EditorContext> : <div className="flex flex-1 items-center justify-center text-brand-600"><Spinner size={24}/></div>)}
      <div className={focusedMode ? "hidden" : "flex min-h-0 flex-1 flex-col-reverse md:flex-row"} aria-hidden={focusedMode || undefined}>
        {/* Left rail */}
        <nav className="flex shrink-0 overflow-x-auto border-t border-ink-200 bg-white md:w-[76px] md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-e md:border-t-0 md:py-2" aria-label="پنل‌های ویرایشگر">
          {PANELS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setPanel((p) => (p === id ? null : id))}
              aria-pressed={panel === id}
              className={`flex min-w-[68px] shrink-0 flex-col items-center gap-1 px-1 py-2 text-[11px] font-medium md:mx-1.5 md:min-w-0 md:rounded-lg ${panel === id ? "text-brand-700 md:bg-brand-50" : "text-ink-500 hover:text-ink-900"}`}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>

        {/* Side panel */}
        {!focusedMode && panel && (
          <aside ref={panel === "position" ? positionPanelRef : undefined}
            className={`relative max-h-[42vh] w-full shrink-0 overflow-y-auto border-t border-ink-200 bg-white p-4 md:max-h-none md:border-e md:border-t-0 ${panel === "position" ? "z-10 shadow-pop md:w-[360px]" : "md:w-[320px]"}`}
            id={panel === "position" ? "editor-position-panel" : undefined} aria-label={panelLabel}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-ink-900">{panelLabel}</h2>
              <IconButton label="بستن پنل" onClick={() => setPanel(null)}>
                <X size={16} />
              </IconButton>
            </div>
            {ctx ? (
              <EditorContext value={ctx}>
                {panel === "templates" && <TemplatesPanel />}
                {panel === "variables" && <VariablesPanel onOpenBulk={() => setPanel("bulk")} />}
                {panel === "ai" && <AiPanel />}
                {panel === "elements" && <ElementsPanel />}
                {panel === "text" && <TextPanel />}
                {panel === "uploads" && <UploadsPanel />}
                {panel === "bulk" && <BulkPanel />}
                {panel === "brand" && <BrandKitPanel />}
                {panel === "background" && <BackgroundPanel />}
                {panel === "position" && <PositionPanel />}
                {panel === "history" && <HistoryPanel saveNow={saveNow} />}
              </EditorContext>
            ) : (
              <div className="flex justify-center py-8 text-brand-600">
                <Spinner size={22} />
              </div>
            )}
          </aside>
        )}

        {/* Workspace */}
        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-ink-200 bg-white">
            {!focusedMode && ctx ? (
              <EditorContext value={ctx}>
                <SelectionInspector />
                <ContextToolbar onOpenBackground={() => setPanel("background")} />
              </EditorContext>
            ) : (
              <div className="h-[88px]" />
            )}
          </div>
          <div
            ref={scrollRef}
            dir="ltr"
            className={`canvas-checker relative min-h-0 flex-1 overflow-auto ${dropActive ? "ring-4 ring-inset ring-brand-500/50" : ""}`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_MIME) || e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setDropActive(true);
              }
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setDropActive(false);
            }}
            onDrop={onDrop}
            onPointerDown={(e) => {
              // Clicking the grey area around the page clears the selection.
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.workspace) engine?.deselect();
            }}
          >
            <div data-workspace="1" className="flex min-h-full min-w-full w-max items-center justify-center p-4 sm:p-6">
              <div ref={hostRef} className="shrink-0 bg-white shadow-[0_2px_12px_rgba(15,13,26,0.12)]" />
            </div>
            {!focusedMode && ctx && state.selection && !panning && !dialog && (
              <EditorContext value={ctx}>
                <SelectionActions workspaceRef={scrollRef} onManageVariables={() => setPanel("variables")} positionOpen={panel === "position"}
                  onTogglePosition={() => setPanel((current) => current === "position" ? null : "position")} />
              </EditorContext>
            )}
            {panning && (
              <div
                className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  const el = scrollRef.current;
                  if (!el) return;
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                  panStart.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
                }}
                onPointerMove={(e) => {
                  const el = scrollRef.current;
                  const start = panStart.current;
                  if (!el || !start) return;
                  el.scrollLeft = start.left - (e.clientX - start.x);
                  el.scrollTop = start.top - (e.clientY - start.y);
                }}
                onPointerUp={() => (panStart.current = null)}
              />
            )}
            {!engine && (
              <div className="absolute inset-0 flex items-center justify-center text-brand-600">
                <Spinner size={28} />
              </div>
            )}
          </div>
          {!focusedMode && ctx && (
            <EditorContext value={ctx}>
              <PageStrip onFit={() => fit()} onFill={() => fit(engineRef.current, "fill")}
                onManualZoom={() => { autoFit.current = null; }} zoomMode={autoFit.current} onPreview={openInteractivePreview} />
            </EditorContext>
          )}
        </main>
      </div>

      {ctx && (
        <EditorContext value={ctx}>
          <DownloadDialog open={dialog === "download"} onClose={() => setDialog(null)} title={title} />
          <ShareDialog open={dialog === "share" && design.canPublish !== false} onClose={() => setDialog(null)} initialToken={design.shareToken} publicPublishing={design.publicPublishing} publishRevision={async () => {
            if (!(await saveNow()) || save.current.dirty) throw new Error("هنوز آخرین تغییرات ذخیره نشده است.");
            return save.current.base;
          }} hasPosterFields={state.posterFields.some((field) => field.kind !== "button")} responsivePoster={state.posterLayout === "responsive"} posterPresentation={dialog === "share" && isPosterShare({ version: 1, width: state.width, height: state.height, pages: state.pages.map((page) => page.data), posterFields: state.posterFields, posterLayout: state.posterLayout })} />
          <ResizeDialog open={dialog === "resize"} onClose={() => setDialog(null)} />
          <Dialog open={dialog==="bulk"} onClose={()=>setDialog(null)} title="ساخت گروهی" width="max-w-3xl"><div className="max-h-[70vh] overflow-y-auto"><BulkPanel/></div></Dialog>
        </EditorContext>
      )}
      <ShortcutsDialog open={dialog === "shortcuts"} onClose={() => setDialog(null)} focused={focusedMode}/>

      <div className="pointer-events-none fixed bottom-28 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === "error" ? "alert" : "status"} className={`pointer-events-auto rounded-lg px-4 py-2 text-sm shadow-pop ${t.tone === "error" ? "bg-danger-600 text-white" : "bg-ink-900 text-white"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
