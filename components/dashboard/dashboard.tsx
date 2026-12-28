"use client";

import {
  Copy,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  FolderPlus,
  Clock,
  SlidersHorizontal,
  LayoutGrid,
  Sparkles,
  Workflow,
  LayoutTemplate,
  Star,
  RotateCcw,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { categoryLabel, formatNumber, formatShortDate, normalizeSearch } from "@/lib/i18n";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { api } from "@/lib/api-client";
import { createStoryPoster, STORY_TITLE } from "@/lib/design/story-poster";
import { createGuidedEvent } from "@/lib/design/guided-event";
import { presetById } from "@/lib/design/presets";
import { getTemplate, TEMPLATE_CATEGORIES, TEMPLATES, templateToDoc, type Template } from "@/lib/design/templates";
import { blankDoc, MAX_DIMENSION, MIN_DIMENSION, type DesignDoc, type PageData } from "@/lib/design/types";
import { DesignPreview } from "@/components/design-preview";
import { Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo";
import { WorkspaceMobileHeader, WorkspaceSidebar } from "./workspace-navigation";
import { studioAction, studioCard, studioCollectionGrid, studioContent, studioEmpty, studioMeta, studioSectionTitle, studioShell, studioThumb, studioTitle } from "./workspace-style";
import { Popover } from "@/components/ui/popover";
import { PosterAssistant } from "./poster-assistant";

type DesignSummary = {
  id: string;
  title: string;
  width: number;
  height: number;
  thumbnail: string | null;
  shared: boolean;
  folderId: string | null;
  workspaceId: string | null;
  favourite: boolean;
  deletedAt: number | null;
  updatedAt: number;
};
type Folder = { id: string; name: string };
type Workspace = { id: string; name: string; role: "admin" | "editor" | "viewer" };

const templatePages = new Map<string, PageData>(
  TEMPLATES.map((t) => [t.id, { id: t.id, background: t.pages[0].background, objects: t.pages[0].objects }]),
);

const POSTER_PRESET = presetById("poster");

export function Dashboard({ user, canManageUsers = false, restricted = false }: { user: { name: string; email: string }; canManageUsers?: boolean; restricted?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [designs, setDesigns] = useState<DesignSummary[] | null>(null);
  const templatesRef = useRef<HTMLElement>(null);
  const designsRef = useRef<HTMLElement>(null);
  const designsReady = designs !== null;

  const revealSection = useCallback(() => {
    const hash = window.location.hash;
    const section = hash === "#templates" ? templatesRef.current : hash === "#designs" ? designsRef.current : null;
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  }, []);

  function navigateSection(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = event.currentTarget.hash;
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    // A second click on the same fragment does not fire hashchange.
    revealSection();
  }

  useEffect(() => {
    // Projects load above the gallery. Re-align after the initial list replaces the spinner.
    let frame: number;
    const restore = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(revealSection);
    };
    restore();
    window.addEventListener("hashchange", restore);
    window.addEventListener("popstate", restore);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", restore);
      window.removeEventListener("popstate", restore);
    };
  }, [designsReady, revealSection]);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [newWorkspace, setNewWorkspace] = useState("");
  const [view, setView] = useState<"active" | "campaigns" | "favourites" | "trash">("active");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [newFolder, setNewFolder] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [submittingDesign, setSubmittingDesign] = useState(false);
  const [openingDesign, startOpeningDesign] = useTransition();
  const createRequest = useRef(false);
  const creating = submittingDesign || openingDesign;
  const [importing, setImporting] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [renaming, setRenaming] = useState<DesignSummary | null>(null);
  const [deleting, setDeleting] = useState<DesignSummary | null>(null);
  const autoTemplate = useRef(false);
  const importInput = useRef<HTMLInputElement>(null);
  const canCreate = (!restricted || !!workspaceId) && (!workspaceId || workspaces.find((workspace) => workspace.id === workspaceId)?.role !== "viewer");

  const load = useCallback(async () => {
    if (restricted && !workspaceId) return;
    try {
      const params = new URLSearchParams({ view });
      if (workspaceId) params.set("workspace", workspaceId);
      if (folderId && view !== "trash" && !workspaceId) params.set("folder", folderId);
      const data = await api<{ designs: DesignSummary[] }>(`/api/designs?${params}`);
      setDesigns(data.designs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "طرح‌ها بارگذاری نشدند");
    }
  }, [folderId, view, workspaceId, restricted]);

  useEffect(() => {
    if (restricted && !workspaceId) return;
    let alive = true;
    const params = new URLSearchParams({ view });
    if (workspaceId) params.set("workspace", workspaceId);
    if (folderId && view !== "trash" && !workspaceId) params.set("folder", folderId);
    api<{ designs: DesignSummary[] }>(`/api/designs?${params}`)
      .then((data) => { if (alive) setDesigns(data.designs); })
      .catch((err: unknown) => { if (alive) setError(err instanceof Error ? err.message : "طرح‌ها بارگذاری نشدند"); });
    return () => { alive = false; };
  }, [folderId, view, workspaceId, restricted]);

  useEffect(() => {
    if (!restricted) api<{ folders: Folder[] }>("/api/folders").then((data) => setFolders(data.folders)).catch((err: Error) => setError(err.message));
    api<{ workspaces: Workspace[] }>("/api/workspaces").then((data) => {
      setWorkspaces(data.workspaces);
      const last = sessionStorage.getItem("lumio-workspace");
      if (last && data.workspaces.some((workspace) => workspace.id === last)) setWorkspaceId(last);
      else if (restricted) setWorkspaceId(data.workspaces[0]?.id ?? null);
    }).catch((err: Error) => setError(err.message));
  }, [restricted]);

  const create = useCallback(
    async (title: string, doc: DesignDoc) => {
      if (!canCreate) { setError("ناظرها در این فضای کاری اجازهٔ ساخت طرح ندارند"); return; }
      if (createRequest.current || openingDesign) return;
      createRequest.current = true;
      setSubmittingDesign(true);
      setError(null);
      try {
        const { design } = await api<{ design: { id: string } }>("/api/designs", {
          method: "POST",
          json: { title, doc, ...(workspaceId ? { workspaceId } : {}) },
        });
        startOpeningDesign(() => router.push(`/design/${design.id}`));
      } catch (err) {
        setError(err instanceof Error ? err.message : "طرح ساخته نشد");
      } finally {
        // Back navigation can restore this dashboard with its state intact.
        createRequest.current = false;
        setSubmittingDesign(false);
      }
    },
    [router, workspaceId, canCreate, openingDesign],
  );

  const fromTemplate = useCallback((t: Template) => create(t.name, templateToDoc(t)), [create]);

  // Landing page links to /dashboard?template=<id>; create it once after login.
  useEffect(() => {
    const id = params.get("template");
    const t = id ? getTemplate(id) : undefined;
    if (t && !autoTemplate.current) {
      autoTemplate.current = true;
      void fromTemplate(t);
    }
  }, [params, fromTemplate]);

  const q = normalizeSearch(query);
  const filteredTemplates = useMemo(
    () =>
      TEMPLATES.filter(
        (t) =>
          (!category || t.category === category) &&
          (!q || normalizeSearch(t.name).includes(q) || normalizeSearch(categoryLabel(t.category)).includes(q) || t.tags.some((tag) => tag.includes(q))),
      ),
    [category, q],
  );
  const filteredDesigns = designs?.filter((d) => !q || normalizeSearch(d.title).includes(q)) ?? null;

  async function duplicate(d: DesignSummary) {
    await api(`/api/designs/${d.id}/duplicate`, { method: "POST" }).catch((e: Error) => setError(e.message));
    await load();
  }

  async function importProject(file: File) {
    if (!canCreate) return;
    setImporting(true);
    setError(null);
    try {
      const { importPortableProject } = await import("@/components/editor/export");
      const id = await importPortableProject(file, workspaceId);
      router.push(`/design/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "پروژه وارد نشد");
    } finally {
      setImporting(false);
      if (importInput.current) importInput.current.value = "";
    }
  }

  return (
    <div className={studioShell}>
      <WorkspaceSidebar user={user} current="home" canManageUsers={canManageUsers} onCreate={() => setCustomOpen(true)} navigateSection={navigateSection} />

      <div className="min-w-0 flex-1">
        <WorkspaceMobileHeader user={user} current="home" canManageUsers={canManageUsers} onCreate={() => setCustomOpen(true)} />

        <main className={studioContent}>
          {error && (
            <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="underline">بستن</button>
            </div>
          )}

          <section aria-labelledby="studio-heading" className="overflow-hidden rounded-2xl bg-[#201e25]">
            <div className="relative overflow-hidden bg-[radial-gradient(ellipse_at_8%_0%,rgba(0,196,204,0.3),transparent_42%),radial-gradient(ellipse_at_92%_0%,rgba(121,38,224,0.48),transparent_50%),linear-gradient(180deg,#232032_0%,#1f1e24_100%)] px-4 pb-8 pt-12 text-center sm:px-8 sm:pt-14">
              <h1 id="studio-heading" className="bg-gradient-to-r from-[#32d3df] via-[#9aabff] to-[#8d56f7] bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
                امروز چه چیزی طراحی می‌کنی؟
              </h1>
              <div className="mt-6 flex items-center justify-center gap-2 text-xs">
                <span className="rounded-full border border-[#9e64eb]/70 bg-[#7643b2]/30 px-4 py-1.5 font-semibold text-white">خانه</span>
                <a href="#templates" onClick={navigateSection} className="rounded-full border border-white/40 px-4 py-1.5 text-[#e5e2ec] transition-colors hover:border-white hover:text-white">قالب‌ها</a>
              </div>
              <div className="mx-auto mt-5 flex h-14 w-full max-w-[800px] items-center gap-3 rounded-2xl border border-[#8f58d2] bg-[#1d1c22] px-5 shadow-[0_0_24px_rgba(129,56,237,0.28)] focus-within:ring-2 focus-within:ring-[#ad7bf0]">
                <Search className="h-5 w-5 shrink-0 text-[#e5e2ec]" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("templates")?.scrollIntoView({ behavior: "smooth" }); }} placeholder="جست‌وجو در طرح‌ها و قالب‌ها" aria-label="جست‌وجوی طرح و قالب" className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-[#a6a2ad] focus:outline-none" />
              </div>
            </div>

            <div className="px-3 pb-7 pt-6 sm:px-6">
              <h2 className="mb-5 text-lg font-semibold text-white sm:hidden">ساخت سریع</h2>
              <div dir="rtl" role="group" aria-label="میان‌برهای ساخت" className="mx-auto grid max-w-lg grid-cols-5 gap-2 pb-2 sm:gap-3">
                {POSTER_PRESET && (
                  <button type="button" disabled={creating || !canCreate} onClick={() => create(POSTER_PRESET.name, blankDoc(POSTER_PRESET.width, POSTER_PRESET.height))} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] transition-colors hover:text-white disabled:opacity-50">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md sm:h-14 sm:w-14"><LayoutGrid className="h-6 w-6" /></span>پوستر
                  </button>
                )}
                <a href="#templates" onClick={navigateSection} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f3f0f8] text-[#7d2ae8] sm:h-14 sm:w-14"><LayoutTemplate className="h-6 w-6" /></span>قالب‌ها
                </a>
                <button type="button" disabled={!canCreate} onClick={() => setCustomOpen(true)} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#efedf2] text-[#24222b] sm:h-14 sm:w-14"><SlidersHorizontal className="h-6 w-6" /></span>اندازهٔ دلخواه
                </button>
                <button type="button" disabled={!canCreate} onClick={() => setAssistantOpen(true)} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-600 text-white sm:h-14 sm:w-14"><Sparkles className="h-6 w-6" /></span>هوش مصنوعی
                </button>
                <button type="button" disabled={creating || !canCreate} onClick={() => void create("پویش جدید", createGuidedEvent())} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white disabled:opacity-50" title="ساخت پویش با سه صفحهٔ آماده">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-600 text-white shadow-md sm:h-14 sm:w-14"><Workflow className="h-6 w-6" /></span>ساخت پویش
                </button>
              </div>
            </div>
          </section>

          <section aria-label="فضاهای کاری تیمی" className="rounded-2xl border border-white/10 bg-[#25232b] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-semibold text-white">فضای کاری <select value={workspaceId ?? ""} onChange={(event) => { const id = event.target.value; setDesigns(null); setWorkspaceId(id || null); setFolderId(null); if (id) sessionStorage.setItem("lumio-workspace", id); else sessionStorage.removeItem("lumio-workspace"); }} className="ms-2 rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-sm text-white">{!restricted && <option value="">شخصی</option>}{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></label>
              {!restricted && (<form onSubmit={async (event) => { event.preventDefault(); if (!newWorkspace.trim()) return; try { const { workspace } = await api<{ workspace: Workspace }>("/api/workspaces", { method: "POST", json: { name: newWorkspace.trim() } }); setWorkspaces((current) => [...current, workspace]); setWorkspaceId(workspace.id); sessionStorage.setItem("lumio-workspace", workspace.id); setNewWorkspace(""); } catch (err) { setError(err instanceof Error ? err.message : "فضای کاری ساخته نشد"); } }} className="flex gap-2"><input aria-label="نام فضای کاری جدید" placeholder="فضای کاری تیمی جدید" maxLength={80} value={newWorkspace} onChange={(event) => setNewWorkspace(event.target.value)} className="min-w-0 rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-xs text-white" /><button type="submit" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">ساخت</button></form>)}
            </div>
            {canManageUsers && <Link href="/dashboard/settings/access" className="mt-3 inline-block text-sm text-violet-300 hover:underline">مدیریت سطح دسترسی اعضا</Link>}
          </section>

          <section ref={designsRef} tabIndex={-1} id="designs" aria-labelledby="designs-heading" className="scroll-mt-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="designs-heading" className={studioSectionTitle}>{workspaceId ? "طرح‌های تیم" : "طرح‌های شما"}</h2>
              <div className="flex items-center gap-3">
                {q && <span className="text-xs text-[#aaa5b2]">نتایج جست‌وجوی «{query}»</span>}
                <input ref={importInput} type="file" accept=".postermaker,.lumio" className="sr-only" aria-label="انتخاب پروژهٔ پوسترساز" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importProject(file); }} />
                <button type="button" disabled={!canCreate || importing} onClick={() => importInput.current?.click()} className={`${studioAction} disabled:opacity-50`}>
                  {importing ? <Spinner size={14} /> : <Upload size={14} />} وارد کردن پروژه
                </button>
              </div>
            </div>
            <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="فیلتر طرح‌ها">
              {(["active", "campaigns", "favourites", "trash"] as const).filter(item => !restricted || item !== "trash").map((item) => (
                <button key={item} type="button" aria-pressed={view === item} onClick={() => { if (view !== item || folderId) { setDesigns(null); setView(item); setFolderId(null); } }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${view === item ? "bg-[#7140b8] text-white" : "bg-white/5 text-[#bbb6c5] hover:bg-white/10"}`}>{item === "active" ? "همه طرح‌ها" : item === "campaigns" ? "پویش‌ها" : item === "favourites" ? "علاقه‌مندی‌ها" : "سطل زباله"}</button>
              ))}
              {!restricted && view !== "trash" && !workspaceId && <select aria-label="فیلتر بر اساس پوشه" value={folderId ?? ""} onChange={(event) => setFolderId(event.target.value || null)} className="rounded-full border border-white/10 bg-[#29272e] px-3 py-1.5 text-xs text-white"><option value="">همهٔ پوشه‌ها</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>}
              {folderId && <button type="button" onClick={async () => { if (!window.confirm("این پوشه حذف شود؟ طرح‌های آن در «همهٔ طرح‌ها» باقی می‌مانند.")) return; await api(`/api/folders/${folderId}`, { method: "DELETE" }).then(() => { setFolders((current) => current.filter((folder) => folder.id !== folderId)); setFolderId(null); }).catch((err: Error) => setError(err.message)); }} className="text-xs text-rose-300 hover:underline">حذف پوشه</button>}
            </div>
            {!restricted && view !== "trash" && !workspaceId && <form className="mb-5 flex max-w-xs gap-2" onSubmit={async (event) => { event.preventDefault(); if (!newFolder.trim()) return; try { const { folder } = await api<{ folder: Folder }>("/api/folders", { method: "POST", json: { name: newFolder.trim() } }); setFolders((current) => [...current, folder]); setNewFolder(""); setFolderId(folder.id); } catch (err) { setError(err instanceof Error ? err.message : "پوشه ساخته نشد"); } }}><input aria-label="نام پوشهٔ جدید" placeholder="نام پوشهٔ جدید" maxLength={80} value={newFolder} onChange={(event) => setNewFolder(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#29272e] px-3 py-2 text-xs text-white" /><button type="submit" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">ساخت پوشه</button></form>}
            {filteredDesigns === null ? (
              <div className="flex h-40 items-center justify-center rounded-xl bg-white/5"><Spinner className="text-[#a979f0]" size={28} /></div>
            ) : filteredDesigns.length === 0 ? (
              <div className={studioEmpty}>
                <FolderPlus className="h-8 w-8 text-[#a979f0]" />
                <p className="mt-3 text-sm font-semibold">{q ? "طرحی پیدا نشد" : view === "trash" ? "سطل زباله خالی است" : view === "campaigns" ? "هنوز پویشی ذخیره نشده است" : "طرح‌هایت اینجا نمایش داده می‌شوند"}</p>
                <p className="mt-1 text-xs text-[#aaa5b2]">{q ? "عبارت دیگری را جست‌وجو کن." : view === "trash" ? "می‌توانی طرح‌های حذف‌شده را از اینجا بازیابی کنی." : "برای شروع یک اندازه یا قالب انتخاب کن."}</p>
              </div>
            ) : (
              <ul className={studioCollectionGrid}>
                {filteredDesigns.map((d) => (
                  <LumioDesignCard key={d.id} design={d} folders={workspaceId ? [] : folders} readOnly={!canCreate} canDelete={!restricted} onRename={() => setRenaming(d)} onDuplicate={() => duplicate(d)} onDelete={() => setDeleting(d)} onFavourite={async () => { await api(`/api/designs/${d.id}`, { method: "PATCH", json: { favourite: !d.favourite } }).then(() => load()).catch((err: Error) => setError(err.message)); }} onMove={async (target) => { await api(`/api/designs/${d.id}`, { method: "PATCH", json: { folderId: target } }).then(() => load()).catch((err: Error) => setError(err.message)); }} onRestore={async () => { await api(`/api/designs/${d.id}`, { method: "POST" }).then(() => load()).catch((err: Error) => setError(err.message)); }} />
                ))}
              </ul>
            )}
          </section>

          <section ref={templatesRef} tabIndex={-1} id="templates" aria-labelledby="templates-heading" className="scroll-mt-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="templates-heading" className={studioSectionTitle}>قالب‌های پیشنهادی</h2>
                <p className="mt-1 text-xs text-[#aaa5b2]">یک چیدمان انتخاب کن و به سبک خودت تغییرش بده.</p>
              </div>
              <div className="flex max-w-full flex-wrap gap-1" role="group" aria-label="دسته‌بندی قالب‌ها">
                {[null, ...TEMPLATE_CATEGORIES].map((c) => (
                  <button key={c ?? "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors ${category === c ? "bg-[#7140b8] text-white" : "text-[#aaa5b2] hover:bg-white/10 hover:text-white"}`}>{c ? categoryLabel(c) : "همه"}</button>
                ))}
              </div>
            </div>
            <button type="button" disabled={creating || !canCreate} onClick={() => void create(STORY_TITLE, createStoryPoster())}
              className="mb-5 flex min-h-16 w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d49f5a]/45 bg-[#493152] px-4 py-3 text-start text-white hover:bg-[#563961] disabled:opacity-50">
              <span><span className="block text-sm font-bold">نمونهٔ تعاملی: قصه‌ساز</span><span className="mt-1 block text-xs text-[#f3d9bd]">۴ سؤال با گزینه‌های نمایان؛ ساخت قصه از پاسخ‌ها</span></span>
              <span className="rounded-full bg-[#fff2dd] px-3 py-1.5 text-xs font-semibold text-[#682d80]">باز کردن در ویرایشگر</span>
            </button>
            <Link href="/dashboard/book-festival" className="mb-5 flex min-h-16 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#a97bf6]/50 bg-[#3b2759] px-4 py-3 text-white hover:bg-[#4a306f]">
              <span>
                <span className="block text-sm font-bold">نمونهٔ تعاملی: جشنوارهٔ کتاب</span>
                <span className="mt-1 block text-xs text-[#e2d2fc]">۴ انتخاب، ۲۴ نتیجهٔ ممکن</span>
              </span>
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-brand-700">امتحان نمونه</span>
            </Link>
            {filteredTemplates.length === 0 ? (
              <p className="rounded-xl border border-white/10 p-8 text-center text-sm text-[#aaa5b2]">قالبی مطابق جست‌وجو پیدا نشد.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {filteredTemplates.map((t) => {
                  const page = templatePages.get(t.id);
                  if (!page) return null;
                  return (
                    <button key={t.id} type="button" disabled={creating || !canCreate} onClick={() => fromTemplate(t)} className="group overflow-hidden rounded-xl border border-white/10 bg-[#29272e] text-start transition-colors hover:border-[#9e64eb] disabled:opacity-50">
                      <div className="aspect-[4/3] overflow-hidden bg-[#34313c]"><DesignPreview page={page} width={t.width} height={t.height} alt={`${t.name} template`} className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]" /></div>
                      <div className="p-3"><span className="block truncate text-sm font-semibold text-white">{t.name}</span><span className="mt-1 block text-xs text-[#aaa5b2]">{categoryLabel(t.category)} · {formatNumber(t.pages.length)} صفحه</span></div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* PosterMaker Sheet Modals */}
      <PosterAssistant open={assistantOpen} onClose={() => setAssistantOpen(false)} onCreate={create} creating={creating} />
      <CustomSizeDialog
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        onCreate={(w, h) => create("طرح بدون عنوان", blankDoc(w, h))}
      />

      <RenameDialog
        key={renaming?.id ?? "none"}
        design={renaming}
        onClose={() => setRenaming(null)}
        onSaved={() => {
          setRenaming(null);
          void load();
        }}
      />

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} title={view === "trash" ? "برای همیشه حذف شود؟" : "به سطل زباله منتقل شود؟"}>
        <div className="p-1">
          <p className="text-xs text-[#86868b] leading-relaxed">
            {view === "trash" ? <> «{deleting?.title}» و تاریخچهٔ آن برای همیشه حذف می‌شوند.</> : <> «{deleting?.title}» به سطل زباله منتقل می‌شود و بعداً قابل بازیابی است.</>}
          </p>
          <div className="mt-6 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-[#1d1d1f] hover:bg-black/[0.08] transition-colors"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!deleting) return;
                await api(`/api/designs/${deleting.id}${view === "trash" ? "?permanent=1" : ""}`, { method: "DELETE" }).catch((e: Error) => setError(e.message));
                setDeleting(null);
                void load();
              }}
              className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 shadow-sm transition-colors"
            >
              {view === "trash" ? "حذف دائمی" : "انتقال به سطل زباله"}
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function LumioDesignCard({
  design,
  folders,
  readOnly,
  canDelete,
  onRename,
  onDuplicate,
  onDelete,
  onFavourite,
  onMove,
  onRestore,
}: {
  design: DesignSummary;
  folders: Folder[];
  readOnly: boolean;
  canDelete: boolean;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onFavourite: () => void;
  onMove: (folderId: string | null) => void;
  onRestore: () => void;
}) {
  return (
    <li className="group relative list-none">
      <Link
        href={`/design/${design.id}`}
        aria-disabled={!!design.deletedAt}
        onClick={(event) => { if (design.deletedAt) event.preventDefault(); }}
        className={`block ${studioCard}`}
      >
        <div className={studioThumb}>
          {design.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={design.thumbnail}
              alt=""
              className="max-h-full max-w-full rounded shadow-sm transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div
              className="max-h-full max-w-full rounded bg-white shadow-sm ring-1 ring-black/5"
              style={{ aspectRatio: `${design.width} / ${design.height}`, height: "100%" }}
            />
          )}
        </div>

        <div className="mt-3">
          <p className={`truncate ${studioTitle}`}>
            {design.title}
          </p>
          <div className={`mt-1 flex items-center justify-between ${studioMeta}`}>
            <span>{design.width} × {design.height}</span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatShortDate(design.updatedAt)}
            </span>
          </div>
          {design.shared && (
            <span className="mt-1.5 inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
              پیوند اشتراک‌گذاری
            </span>
          )}
          {design.favourite && <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-amber-300"><Star className="h-3 w-3 fill-current" /> علاقه‌مندی</span>}
        </div>
      </Link>

      {!readOnly && (
        <div className="absolute end-4 top-4">
          <Popover
            role="menu"
            label={"اقدام‌های " + design.title}
            align="end"
            className="w-44 rounded-xl p-1.5"
            trigger={({ open, toggle }) => (
              <button
                type="button"
                aria-label={"اقدام‌های " + design.title}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={toggle}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#26232d]/90 text-white shadow-md opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100 ring-1 ring-white/20"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            )}
          >
            {(close) => (<>
              {(design.deletedAt
                ? [{ label: "بازیابی", icon: RotateCcw, action: onRestore, danger: false }, { label: "حذف دائمی", icon: Trash2, action: onDelete, danger: true }].filter(item => canDelete || item.action !== onDelete)
                : [{ label: "تغییر نام", icon: Pencil, action: onRename, danger: false }, { label: "ساخت کپی", icon: Copy, action: onDuplicate, danger: false }, { label: design.favourite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها", icon: Star, action: onFavourite, danger: false }, { label: "انتقال به سطل زباله", icon: Trash2, action: onDelete, danger: true }].filter(item => canDelete || item.action !== onDelete)
              ).map(({ label, icon: Icon, action, danger }) => (
                <button
                  key={label}
                  role="menuitem"
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                    action();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    danger
                      ? "text-rose-600 hover:bg-rose-50"
                      : "text-white hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
              {!design.deletedAt && !design.workspaceId && <label className="block border-t border-white/10 px-3 py-2 text-xs text-[#bbb6c5]">پوشه<select aria-label={`Folder for ${design.title}`} value={design.folderId ?? ""} onChange={(event) => { onMove(event.target.value || null); close(); }} className="mt-1 w-full rounded-md bg-[#211e29] p-1 text-white"><option value="">بدون پوشه</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>}
            </>)}
          </Popover>
        </div>
      )}
    </li>
  );
}

function CustomSizeDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (w: number, h: number) => void;
}) {
  const [w, setW] = useState("1080");
  const [h, setH] = useState("1080");
  const valid = [w, h].every(
    (v) => Number.isInteger(Number(v)) && Number(v) >= MIN_DIMENSION && Number(v) <= MAX_DIMENSION,
  );

  return (
    <Dialog open={open} onClose={onClose} title="ابعاد دلخواه بوم">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) {
            onClose();
            onCreate(Number(w), Number(h));
          }
        }}
        className="p-1"
      >
        <p className="text-xs text-[#86868b] mb-4">
          ابعاد بوم طرح جدید را به پیکسل وارد کن.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold text-[#1d1d1f]">
            عرض (پیکسل)
            <input
              type="number"
              min={MIN_DIMENSION}
              max={MAX_DIMENSION}
              value={w}
              onChange={(e) => setW(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-black/[0.02] px-3 py-2 text-sm font-semibold text-[#1d1d1f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-[#1d1d1f]">
            ارتفاع (پیکسل)
            <input
              type="number"
              min={MIN_DIMENSION}
              max={MAX_DIMENSION}
              value={h}
              onChange={(e) => setH(e.target.value)}
              className="w-full rounded-xl border border-black/15 bg-black/[0.02] px-3 py-2 text-sm font-semibold text-[#1d1d1f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
        </div>

        {!valid && (
          <p className="mt-2 text-xs font-medium text-rose-600">
            عدد صحیحی بین {MIN_DIMENSION} و {MAX_DIMENSION}.
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-[#1d1d1f] hover:bg-black/[0.08] transition-colors"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0077ED] disabled:opacity-50 transition-colors"
          >
            ساخت بوم
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function RenameDialog({
  design,
  onClose,
  onSaved,
}: {
  design: DesignSummary | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(design?.title ?? "");
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={!!design} onClose={onClose} title="تغییر نام پروژه">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!design) return;
          try {
            await api(`/api/designs/${design.id}`, { method: "PATCH", json: { title } });
            onSaved();
          } catch (err) {
            setError(err instanceof Error ? err.message : "نام پروژه تغییر نکرد");
          }
        }}
        className="p-1"
      >
        <p className="text-xs text-[#86868b] mb-3">
          نام جدید طرح را وارد کن.
        </p>

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus
          className="w-full rounded-xl border border-black/15 bg-black/[0.02] px-3.5 py-2.5 text-sm font-semibold text-[#1d1d1f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
          aria-label="عنوان طرح"
        />

        {error && <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-[#1d1d1f] hover:bg-black/[0.08] transition-colors"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="rounded-full bg-[#0071E3] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0077ED] disabled:opacity-50 transition-colors"
          >
            ذخیرهٔ تغییرات
          </button>
        </div>
      </form>
    </Dialog>
  );
}
