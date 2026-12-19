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
  Home,
  FolderOpen,
  LayoutTemplate,
  Presentation,
  Image as ImageIcon,
  FileText,
  Video,
  Palette,
  CreditCard,
  Star,
  RotateCcw,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { categoryLabel, formatNumber, formatShortDate, normalizeSearch } from "@/lib/i18n";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { api } from "@/lib/api-client";
import { SIZE_PRESETS } from "@/lib/design/presets";
import { getTemplate, TEMPLATE_CATEGORIES, TEMPLATES, templateToDoc, type Template } from "@/lib/design/templates";
import { blankDoc, MAX_DIMENSION, MIN_DIMENSION, type DesignDoc, type PageData } from "@/lib/design/types";
import { DesignPreview } from "@/components/design-preview";
import { Dialog } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/input";
import { LogoMark } from "@/components/ui/logo";
import { UserMenu } from "./user-menu";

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
type WorkspaceMember = { userId: string; name: string; email: string; role: Workspace["role"] };

const templatePages = new Map<string, PageData>(
  TEMPLATES.map((t) => [t.id, { id: t.id, background: t.pages[0].background, objects: t.pages[0].objects }]),
);

const QUICK_CREATE = [
  { id: "poster", label: "پوستر", icon: LayoutGrid, color: "bg-emerald-600" },
  { id: "presentation", label: "ارائه", icon: Presentation, color: "bg-orange-500" },
  { id: "ig-post", label: "پست شبکه‌های اجتماعی", icon: ImageIcon, color: "bg-rose-500" },
  { id: "ig-story", label: "استوری", icon: ImageIcon, color: "bg-fuchsia-500" },
  { id: "yt-thumb", label: "تصویر بندانگشتی", icon: Video, color: "bg-violet-600" },
  { id: "a4", label: "سند", icon: FileText, color: "bg-cyan-600" },
  { id: "business-card", label: "کارت ویزیت", icon: CreditCard, color: "bg-blue-600" },
  { id: "logo", label: "نشان", icon: Palette, color: "bg-indigo-600" },
];

export function Dashboard({ user }: { user: { name: string; email: string } }) {
  const router = useRouter();
  const params = useSearchParams();
  const [designs, setDesigns] = useState<DesignSummary[] | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [newWorkspace, setNewWorkspace] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"editor" | "viewer">("editor");
  const [view, setView] = useState<"active" | "favourites" | "trash">("active");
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
  const [renaming, setRenaming] = useState<DesignSummary | null>(null);
  const [deleting, setDeleting] = useState<DesignSummary | null>(null);
  const autoTemplate = useRef(false);
  const importInput = useRef<HTMLInputElement>(null);
  const canCreate = !workspaceId || workspaces.find((workspace) => workspace.id === workspaceId)?.role !== "viewer";

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ view });
      if (workspaceId) params.set("workspace", workspaceId);
      if (folderId && view !== "trash" && !workspaceId) params.set("folder", folderId);
      const data = await api<{ designs: DesignSummary[] }>(`/api/designs?${params}`);
      setDesigns(data.designs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "طرح‌ها بارگذاری نشدند");
    }
  }, [folderId, view, workspaceId]);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ view });
    if (workspaceId) params.set("workspace", workspaceId);
    if (folderId && view !== "trash" && !workspaceId) params.set("folder", folderId);
    api<{ designs: DesignSummary[] }>(`/api/designs?${params}`)
      .then((data) => { if (alive) setDesigns(data.designs); })
      .catch((err: unknown) => { if (alive) setError(err instanceof Error ? err.message : "طرح‌ها بارگذاری نشدند"); });
    return () => { alive = false; };
  }, [folderId, view, workspaceId]);

  useEffect(() => {
    api<{ folders: Folder[] }>("/api/folders").then((data) => setFolders(data.folders)).catch((err: Error) => setError(err.message));
    api<{ workspaces: Workspace[] }>("/api/workspaces").then((data) => {
      setWorkspaces(data.workspaces);
      const last = sessionStorage.getItem("lumio-workspace");
      if (last && data.workspaces.some((workspace) => workspace.id === last)) setWorkspaceId(last);
    }).catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    let alive = true;
    api<{ members: WorkspaceMember[] }>(`/api/workspaces/${workspaceId}/members`)
      .then((data) => { if (alive) setMembers(data.members); })
      .catch((err: Error) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [workspaceId]);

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
    <div className="flex min-h-screen flex-1 bg-[#1d1c22] text-[#f7f5fa]">
      <aside className="sticky top-0 hidden h-screen w-[76px] shrink-0 flex-col items-center border-e border-white/10 bg-[#211e29] py-4 md:flex" aria-label="ناوبری فضای کاری">
        <Link href="/dashboard" className="mb-7 flex flex-col items-center gap-1.5 text-[10px] font-semibold text-white" aria-label="صفحهٔ اصلی پوسترساز">
          <LogoMark size={30} />
          <span>پوسترساز</span>
        </Link>
        <button type="button" onClick={() => setCustomOpen(true)} className="mb-5 flex flex-col items-center gap-1 text-[11px] font-medium text-[#e8e3ef]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#8138ed] to-[#ad4ad9] shadow-lg shadow-purple-900/30"><Plus className="h-6 w-6" /></span>
          ساخت
        </button>
        <nav className="flex w-full flex-col items-center gap-1" aria-label="ناوبری اصلی">
          <Link href="/dashboard" aria-current="page" className="flex w-full flex-col items-center gap-1 bg-white/10 py-2.5 text-[11px] text-white"><Home className="h-5 w-5" />خانه</Link>
          <Link href="#designs" className="flex w-full flex-col items-center gap-1 py-2.5 text-[11px] text-[#bbb6c5] transition-colors hover:bg-white/5 hover:text-white"><FolderOpen className="h-5 w-5" />پروژه‌ها</Link>
          <Link href="#templates" className="flex w-full flex-col items-center gap-1 py-2.5 text-[11px] text-[#bbb6c5] transition-colors hover:bg-white/5 hover:text-white"><LayoutTemplate className="h-5 w-5" />قالب‌ها</Link>
        </nav>
        <div className="mt-auto"><UserMenu name={user.name} email={user.email} compact /></div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#211e29] px-4 md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 text-base font-semibold text-white"><LogoMark size={30} />پوسترساز</Link>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setCustomOpen(true)} aria-label="ساخت طرح" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#8138ed] text-white"><Plus className="h-5 w-5" /></button>
            <UserMenu name={user.name} email={user.email} compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1800px] space-y-10 px-4 pb-16 pt-2 sm:px-6 lg:px-8">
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
                <Link href="#templates" className="rounded-full border border-white/40 px-4 py-1.5 text-[#e5e2ec] transition-colors hover:border-white hover:text-white">قالب‌ها</Link>
              </div>
              <div className="mx-auto mt-5 flex h-14 w-full max-w-[800px] items-center gap-3 rounded-2xl border border-[#8f58d2] bg-[#1d1c22] px-5 shadow-[0_0_24px_rgba(129,56,237,0.28)] focus-within:ring-2 focus-within:ring-[#ad7bf0]">
                <Search className="h-5 w-5 shrink-0 text-[#e5e2ec]" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") document.getElementById("templates")?.scrollIntoView({ behavior: "smooth" }); }} placeholder="جست‌وجو در طرح‌ها و قالب‌ها" aria-label="جست‌وجوی طرح و قالب" className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-[#a6a2ad] focus:outline-none" />
              </div>
            </div>

            <div className="px-3 pb-7 pt-6 sm:px-6">
              <h2 className="mb-5 text-lg font-semibold text-white sm:hidden">ساخت سریع</h2>
              <div dir="ltr" className="mx-auto grid max-w-6xl grid-cols-3 gap-x-3 gap-y-5 pb-2 min-[420px]:grid-cols-4 sm:grid-cols-5 xl:grid-cols-10">
                <Link href="#templates" className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f3f0f8] text-[#7d2ae8] sm:h-14 sm:w-14"><LayoutTemplate className="h-6 w-6" /></span>قالب‌ها
                </Link>
                {QUICK_CREATE.map((item) => {
                  const Icon = item.icon;
                  const preset = SIZE_PRESETS.find((p) => p.id === item.id);
                  if (!preset) return null;
                  return (
                    <button key={item.id} type="button" disabled={creating || !canCreate} onClick={() => create(preset.name, blankDoc(preset.width, preset.height))} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] transition-colors hover:text-white disabled:opacity-50">
                      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${item.color} text-white shadow-md sm:h-14 sm:w-14`}><Icon className="h-6 w-6" /></span>
                      <span dir="rtl" className="max-w-full break-words">{item.label}</span>
                    </button>
                  );
                })}
                <button type="button" disabled={!canCreate} onClick={() => setCustomOpen(true)} className="flex min-w-0 flex-col items-center gap-2 text-center text-xs text-[#d7d3de] hover:text-white disabled:opacity-50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#efedf2] text-[#24222b] sm:h-14 sm:w-14"><SlidersHorizontal className="h-6 w-6" /></span>اندازهٔ دلخواه
                </button>
              </div>
            </div>
          </section>

          <section aria-label="فضاهای کاری تیمی" className="rounded-2xl border border-white/10 bg-[#25232b] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-semibold text-white">فضای کاری <select value={workspaceId ?? ""} onChange={(event) => { const id = event.target.value; setDesigns(null); setWorkspaceId(id || null); setFolderId(null); if (id) sessionStorage.setItem("lumio-workspace", id); else sessionStorage.removeItem("lumio-workspace"); }} className="ms-2 rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-sm text-white"><option value="">شخصی</option>{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></label>
              <form onSubmit={async (event) => { event.preventDefault(); if (!newWorkspace.trim()) return; try { const { workspace } = await api<{ workspace: Workspace }>("/api/workspaces", { method: "POST", json: { name: newWorkspace.trim() } }); setWorkspaces((current) => [...current, workspace]); setWorkspaceId(workspace.id); sessionStorage.setItem("lumio-workspace", workspace.id); setNewWorkspace(""); } catch (err) { setError(err instanceof Error ? err.message : "فضای کاری ساخته نشد"); } }} className="flex gap-2"><input aria-label="نام فضای کاری جدید" placeholder="فضای کاری تیمی جدید" maxLength={80} value={newWorkspace} onChange={(event) => setNewWorkspace(event.target.value)} className="min-w-0 rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-xs text-white" /><button type="submit" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">ساخت</button></form>
            </div>
            {workspaceId && <div className="mt-4 border-t border-white/10 pt-4"><h2 className="text-sm font-semibold text-white">اعضا</h2><ul className="mt-2 flex flex-wrap gap-2 text-xs">{members.map((member) => <li key={member.userId} className="rounded-lg bg-white/5 px-3 py-2">{member.name} · {member.role}{workspaces.find((workspace) => workspace.id === workspaceId)?.role === "admin" && member.role !== "admin" && <button type="button" onClick={async () => { try { await api(`/api/workspaces/${workspaceId}/members/${member.userId}`, { method: "DELETE" }); setMembers((current) => current.filter((item) => item.userId !== member.userId)); } catch (err) { setError(err instanceof Error ? err.message : "عضو حذف نشد"); } }} aria-label={`Remove ${member.name}`} className="ms-2 text-rose-300 hover:underline">حذف</button>}</li>)}</ul>
              {workspaces.find((workspace) => workspace.id === workspaceId)?.role === "admin" && <form onSubmit={async (event) => { event.preventDefault(); try { const { member } = await api<{ member: WorkspaceMember }>(`/api/workspaces/${workspaceId}/members`, { method: "POST", json: { email: memberEmail, role: memberRole } }); setMembers((current) => [...current.filter((item) => item.userId !== member.userId), member]); setMemberEmail(""); } catch (err) { setError(err instanceof Error ? err.message : "عضو اضافه نشد"); } }} className="mt-3 flex flex-wrap gap-2"><input type="email" required aria-label="ایمیل عضو" placeholder="ایمیل کاربر موجود" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} className="rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-xs text-white" /><select aria-label="نقش عضو" value={memberRole} onChange={(event) => setMemberRole(event.target.value as "editor" | "viewer")} className="rounded-lg border border-white/10 bg-[#34313c] px-3 py-2 text-xs text-white"><option value="editor">ویرایشگر</option><option value="viewer">ناظر</option></select><button type="submit" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">افزودن عضو</button></form>}
            </div>}
          </section>

          <section id="designs" aria-labelledby="designs-heading" className="scroll-mt-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 id="designs-heading" className="text-xl font-semibold text-[#f3f1f6]">{workspaceId ? "طرح‌های تیم" : "طرح‌های شما"}</h2>
              <div className="flex items-center gap-3">
                {q && <span className="text-xs text-[#aaa5b2]">نتایج جست‌وجوی «{query}»</span>}
                <input ref={importInput} type="file" accept=".postermaker,.lumio" className="sr-only" aria-label="انتخاب پروژهٔ پوسترساز" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importProject(file); }} />
                <button type="button" disabled={!canCreate || importing} onClick={() => importInput.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50">
                  {importing ? <Spinner size={14} /> : <Upload size={14} />} وارد کردن پروژه
                </button>
              </div>
            </div>
            <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="فیلتر طرح‌ها">
              {(["active", "favourites", "trash"] as const).map((item) => (
                <button key={item} type="button" aria-pressed={view === item} onClick={() => { setView(item); setFolderId(null); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${view === item ? "bg-[#7140b8] text-white" : "bg-white/5 text-[#bbb6c5] hover:bg-white/10"}`}>{item === "active" ? "همهٔ طرح‌ها" : item === "favourites" ? "علاقه‌مندی‌ها" : "سطل زباله"}</button>
              ))}
              {view !== "trash" && !workspaceId && <select aria-label="فیلتر بر اساس پوشه" value={folderId ?? ""} onChange={(event) => setFolderId(event.target.value || null)} className="rounded-full border border-white/10 bg-[#29272e] px-3 py-1.5 text-xs text-white"><option value="">همهٔ پوشه‌ها</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>}
              {folderId && <button type="button" onClick={async () => { if (!window.confirm("این پوشه حذف شود؟ طرح‌های آن در «همهٔ طرح‌ها» باقی می‌مانند.")) return; await api(`/api/folders/${folderId}`, { method: "DELETE" }).then(() => { setFolders((current) => current.filter((folder) => folder.id !== folderId)); setFolderId(null); }).catch((err: Error) => setError(err.message)); }} className="text-xs text-rose-300 hover:underline">حذف پوشه</button>}
            </div>
            {view !== "trash" && !workspaceId && <form className="mb-5 flex max-w-xs gap-2" onSubmit={async (event) => { event.preventDefault(); if (!newFolder.trim()) return; try { const { folder } = await api<{ folder: Folder }>("/api/folders", { method: "POST", json: { name: newFolder.trim() } }); setFolders((current) => [...current, folder]); setNewFolder(""); setFolderId(folder.id); } catch (err) { setError(err instanceof Error ? err.message : "پوشه ساخته نشد"); } }}><input aria-label="نام پوشهٔ جدید" placeholder="نام پوشهٔ جدید" maxLength={80} value={newFolder} onChange={(event) => setNewFolder(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#29272e] px-3 py-2 text-xs text-white" /><button type="submit" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">ساخت پوشه</button></form>}
            {filteredDesigns === null ? (
              <div className="flex h-40 items-center justify-center rounded-xl bg-white/5"><Spinner className="text-[#a979f0]" size={28} /></div>
            ) : filteredDesigns.length === 0 ? (
              <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.03] p-6 text-center">
                <FolderPlus className="h-8 w-8 text-[#a979f0]" />
                <p className="mt-3 text-sm font-semibold">{q ? "طرحی پیدا نشد" : view === "trash" ? "سطل زباله خالی است" : "طرح‌هایت اینجا نمایش داده می‌شوند"}</p>
                <p className="mt-1 text-xs text-[#aaa5b2]">{q ? "عبارت دیگری را جست‌وجو کن." : view === "trash" ? "می‌توانی طرح‌های حذف‌شده را از اینجا بازیابی کنی." : "برای شروع یک اندازه یا قالب انتخاب کن."}</p>
              </div>
            ) : (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
                {filteredDesigns.map((d) => (
                  <LumioDesignCard key={d.id} design={d} folders={workspaceId ? [] : folders} readOnly={!canCreate} onRename={() => setRenaming(d)} onDuplicate={() => duplicate(d)} onDelete={() => setDeleting(d)} onFavourite={async () => { await api(`/api/designs/${d.id}`, { method: "PATCH", json: { favourite: !d.favourite } }).then(() => load()).catch((err: Error) => setError(err.message)); }} onMove={async (target) => { await api(`/api/designs/${d.id}`, { method: "PATCH", json: { folderId: target } }).then(() => load()).catch((err: Error) => setError(err.message)); }} onRestore={async () => { await api(`/api/designs/${d.id}`, { method: "POST" }).then(() => load()).catch((err: Error) => setError(err.message)); }} />
                ))}
              </ul>
            )}
          </section>

          <section id="templates" aria-labelledby="templates-heading" className="scroll-mt-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 id="templates-heading" className="text-xl font-semibold text-[#f3f1f6]">قالب‌های پیشنهادی</h2>
                <p className="mt-1 text-xs text-[#aaa5b2]">یک چیدمان انتخاب کن و به سبک خودت تغییرش بده.</p>
              </div>
              <div className="flex max-w-full flex-wrap gap-1" role="group" aria-label="دسته‌بندی قالب‌ها">
                {[null, ...TEMPLATE_CATEGORIES].map((c) => (
                  <button key={c ?? "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors ${category === c ? "bg-[#7140b8] text-white" : "text-[#aaa5b2] hover:bg-white/10 hover:text-white"}`}>{c ? categoryLabel(c) : "همه"}</button>
                ))}
              </div>
            </div>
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
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onFavourite: () => void;
  onMove: (folderId: string | null) => void;
  onRestore: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenu(false);
      }
    }
    if (menu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menu]);

  return (
    <li className="group relative list-none" ref={menuRef}>
      <Link
        href={`/design/${design.id}`}
        aria-disabled={!!design.deletedAt}
        onClick={(event) => { if (design.deletedAt) event.preventDefault(); }}
        className="block rounded-xl border border-white/10 bg-[#29272e] p-3 transition-colors duration-200 hover:border-[#9e64eb]"
      >
        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-[#36333e] p-2">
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
          <p className="truncate text-xs font-bold text-white group-hover:text-[#d7bbff] transition-colors">
            {design.title}
          </p>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#aaa5b2]">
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

      {/* Floating PosterMaker Action Button */}
      {!readOnly && <button
        type="button"
        aria-label={`Actions for ${design.title}`}
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setMenu((m) => !m);
        }}
        className="absolute end-4 top-4 flex h-7 w-7 items-center justify-center rounded-full bg-[#26232d]/90 text-white shadow-md opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 ring-1 ring-white/20"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>}

      {menu && (
        <div
          role="menu"
          className="absolute end-3 top-12 z-50 w-44 rounded-xl border border-white/10 bg-[#2b2833] p-1.5 text-white shadow-2xl animate-in fade-in zoom-in-95 duration-100"
        >
          {(design.deletedAt
            ? [{ label: "بازیابی", icon: RotateCcw, action: onRestore, danger: false }, { label: "حذف دائمی", icon: Trash2, action: onDelete, danger: true }]
            : [{ label: "تغییر نام", icon: Pencil, action: onRename, danger: false }, { label: "ساخت کپی", icon: Copy, action: onDuplicate, danger: false }, { label: design.favourite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها", icon: Star, action: onFavourite, danger: false }, { label: "انتقال به سطل زباله", icon: Trash2, action: onDelete, danger: true }]
          ).map(({ label, icon: Icon, action, danger }) => (
            <button
              key={label}
              role="menuitem"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setMenu(false);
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
          {!design.deletedAt && !design.workspaceId && <label className="block border-t border-white/10 px-3 py-2 text-xs text-[#bbb6c5]">پوشه<select aria-label={`Folder for ${design.title}`} value={design.folderId ?? ""} onChange={(event) => { onMove(event.target.value || null); setMenu(false); }} className="mt-1 w-full rounded-md bg-[#211e29] p-1 text-white"><option value="">بدون پوشه</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>}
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
