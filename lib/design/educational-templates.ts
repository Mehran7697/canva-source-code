
import { circle, rect, text } from "./builders";
import { MAX_POSTER_FIELDS, type PageBackground, type PageData, type PosterField, type SerializedObject } from "./types";

export const EDUCATIONAL_SIZE = { width: 900, height: 1200 } as const;

export const EDUCATIONAL_CATEGORIES = [
  { id: "start", label: "شروع" },
  { id: "finish", label: "پایان" },
  { id: "student", label: "اطلاعات دانش‌آموز" },
  { id: "choice", label: "چندگزینه‌ای" },
  { id: "blank", label: "جای خالی" },
  { id: "yes-no", label: "بله یا خیر" },
  { id: "true-false", label: "درست یا نادرست" },
  { id: "blank-choice", label: "جای خالی چندگزینه‌ای" },
  { id: "inline-blank-choice", label: "جای خالی داخل جمله (انتخابی)" },
  { id: "inline-blank-text", label: "جای خالی داخل جمله (تایپی)" },
  { id: "short", label: "پاسخ کوتاه" },
  { id: "written", label: "پاسخ تشریحی" },
  { id: "numeric", label: "پاسخ عددی" },
  { id: "multi", label: "چندپاسخی" },
  { id: "match", label: "وصل‌کردنی" },
  { id: "order", label: "ترتیب‌دادنی" },
  { id: "two-blanks", label: "چند جای خالی" },
  { id: "photo", label: "پاسخ تصویری" },
] as const;

export type EducationCategory = typeof EDUCATIONAL_CATEGORIES[number]["id"];
type DraftField = Omit<PosterField, "id">;
type Palette = { background: string; accent: string; pale: string; ink: string; secondary: string };
type Template = { id: EducationCategory; name: string; hint: string; page: PageData; fields: PosterField[] };

const palettes: Record<"start" | "finish" | "student" | "choice" | "blank", Palette> = {
  start: { background: "#191644", accent: "#6F4AF5", pale: "#342A65", ink: "#FFFFFF", secondary: "#DAD4FF" },
  finish: { background: "#13342F", accent: "#176850", pale: "#245248", ink: "#FFFFFF", secondary: "#C9EEE0" },
  student: { background: "#F1F1FF", accent: "#6543DC", pale: "#DFD8FF", ink: "#211744", secondary: "#634C87" },
  choice: { background: "#EEF9F6", accent: "#176850", pale: "#C8ECDE", ink: "#142D28", secondary: "#38675C" },
  blank: { background: "#FFF4E5", accent: "#8C4B11", pale: "#FFE3BB", ink: "#352114", secondary: "#795536" },
};

function createTemplate(id: EducationCategory, name: string, hint: string, title: string, subtitle: string) {
  const c = id === "start" || id === "finish" || id === "student"
    ? palettes[id] : id === "blank" || id === "blank-choice" || id === "inline-blank-choice" || id === "inline-blank-text" || id === "two-blanks" || id === "numeric"
      ? palettes.blank : palettes.choice;
  const fields: PosterField[] = [];
  const objects: SerializedObject[] = [];
  const field = (definition: DraftField) => {
    const fieldId = id + "-" + fields.length;
    fields.push({ ...definition, id: fieldId });
    return fieldId;
  };
  const txt = (x: number, y: number, w: number, value: string, size: number, fill = c.ink, bold = false, align: "center" | "right" = "center") =>
    text(x, y, w, value, { fontSize: size, fill, fontWeight: bold ? "bold" : "normal", align });
  const button = (x: number, y: number, w: number, caption: string, target: string, validate = false, primary = true) => {
    const h = 100;
    const color = primary ? c.accent : c.pale;
    const ink = primary ? "#FFFFFF" : c.ink;
    const posterFieldId = field({ label: caption, kind: "button", options: [], required: false, showOnPoster: true, button: { caption, target, validate, color, ink } });
    objects.push({ type: "Group", left: x + w / 2, top: y + h / 2, width: w, height: h,
      originX: "center", originY: "center", name: caption, posterFieldId, objects: [
        rect(-w / 2, -h / 2, w, h, color, { radius: 25, name: "__posterButtonBackground" }),
        { ...txt(-w * 0.45, -19.2, w * 0.9, caption, 34, ink, true), name: "__posterButtonCaption" },
      ] });
  };
  function input(label: string, y: number, kind: "text" | "choice" = "text", options: string[] = []) {
    const posterFieldId = field({ label, kind, options, required: true, showOnPoster: true });
    objects.push(rect(104, y, 692, 100, "#FFFFFF", { radius: 24, stroke: c.pale, strokeWidth: 4, name: "پس‌زمینهٔ " + label }));
    objects.push({ ...txt(138, y + 22, 624, label, 40, c.ink), posterFieldId, name: label });
  }
  function frame(label: string, y: number, kind: "text" | "choice" | "photo", settings: {
    x?: number; w?: number; h?: number; options?: string[]; choiceView?: PosterField["choiceView"]; textFormat?: PosterField["textFormat"];
  } = {}) {
    const { x = 104, w = 692, h = 100, options = [], choiceView, textFormat } = settings;
    const posterFieldId = field({ label, kind, options, required: true, showOnPoster: true,
      ...(choiceView ? { choiceView } : {}), ...(textFormat ? { textFormat } : {}) });
    objects.push({ ...rect(x, y, w, h, "#FFFFFF", { radius: 24, stroke: c.pale, strokeWidth: 4, name: label }), posterFieldId });
  }
  function rowChoice(label: string, y: number, options: string[]) {
    objects.push(txt(636, y + 26, 160, label, 30, c.ink, true, "right"));
    frame(label, y, "choice", { w: 502, options });
  }
  function question(prompt: string) {
    objects.push(txt(110, 498, 680, prompt, 40, c.ink, true));
  }
  function questionControls() {
    button(116, 958, 392, "ادامه", "next", true);
    button(534, 958, 250, "قبلی", "previous", false, false);
  }
  objects.push(circle(780, 124, 92, c.pale), circle(104, 930, 54, c.pale),
    rect(298, 115, 304, 70, c.pale, { radius: 35, name: "برچسب آموزشی" }),
    txt(320, 132, 260, "فعالیت آموزشی", 30, c.ink, true),
    txt(80, 264, 740, title, 70, c.ink, true),
    txt(98, 395, 704, subtitle, 35, c.secondary));
  switch (id) {
    case "start":
      objects.push(circle(450, 679, 116, c.pale), txt(340, 622, 220, "➜", 100, "#FFFFFF", true));
      button(198, 904, 504, "شروع فعالیت", "next");
      break;
    case "finish":
      objects.push(circle(450, 679, 116, c.pale), txt(340, 622, 220, "✓", 100, "#FFFFFF", true));
      button(116, 912, 390, "دانلود پوستر", "download");
      button(532, 912, 252, "قبلی", "previous", false, false);
      break;
    case "student":
      objects.push(txt(125, 544, 650, "۱. نام کوچک", 28, c.secondary, true, "right"));
      input("نام کوچک", 593);
      objects.push(txt(125, 739, 650, "۲. کلاس", 28, c.secondary, true, "right"));
      input("کلاس", 785);
      button(116, 958, 392, "ادامه", "next", true);
      button(534, 958, 250, "قبلی", "previous", false, false);
      break;
    case "choice":
      question("کدام‌یک سیاره است؟");
      frame("انتخاب یک گزینه", 620, "choice", { h: 280, choiceView: "cards", options: ["زمین", "ماه", "خورشید", "کهکشان"] });
      questionControls();
      break;
    case "blank":
      objects.push(txt(110, 537, 680, "پایتخت ایران … است.", 43, c.ink, true));
      input("پاسخ کوتاه", 690);
      questionControls();
      break;
    case "yes-no":
      question("آیا زمین به دور خورشید می‌چرخد؟");
      frame("پاسخ بله یا خیر", 650, "choice", { h: 195, choiceView: "cards", options: ["بله", "خیر"] });
      questionControls();
      break;
    case "true-false":
      question("یک ساعت ۶۰ دقیقه است.");
      frame("درستی جمله", 650, "choice", { h: 195, choiceView: "cards", options: ["درست", "نادرست"] });
      questionControls();
      break;
    case "blank-choice":
      question("زنبور از شهد گل … درست می‌کند.");
      input("جای خالی را انتخاب کن", 680, "choice", ["عسل", "شیر", "آب", "روغن"]);
      questionControls();
      break;
    case "inline-blank-choice": {
      const posterFieldId = field({ label: "جای خالی جمله", kind: "choice", options: ["عسل", "شیر", "آب", "روغن"], required: true, showOnPoster: true });
      objects.push({ ...txt(70, 530, 760, "زنبور از شهد گل … درست می‌کند.", 40, c.ink, true), posterTextInput: true,
        posterTextBindings: [{ token: "…", fieldId: posterFieldId }], name: "جملهٔ دارای جای خالی" });
      questionControls();
      break;
    }
    case "inline-blank-text": {
      const posterFieldId = field({ label: "پاسخ جای خالی", kind: "text", options: [], required: true, showOnPoster: true });
      objects.push({ ...txt(70, 530, 760, "زنبور از شهد گل … درست می‌کند.", 40, c.ink, true), posterTextInput: true,
        posterTextBindings: [{ token: "…", fieldId: posterFieldId }], name: "جملهٔ قابل تکمیل" });
      questionControls();
      break;
    }
    case "short":
      question("یک جانور نام ببر که در آب زندگی می‌کند.");
      input("نام جانور", 700);
      questionControls();
      break;
    case "written":
      question("چرا بهتر است در مصرف آب صرفه‌جویی کنیم؟");
      frame("پاسخ را در چند جمله بنویس", 655, "text", { h: 215 });
      questionControls();
      break;
    case "numeric":
      question("اگر ۷ مداد داشته باشی و ۵ مداد دیگر بگیری، چند مداد داری؟");
      frame("عدد پاسخ", 690, "text", { textFormat: "digits" });
      questionControls();
      break;
    case "multi":
      question("کدام گزینه‌ها میوه‌اند؟");
      frame("میوه‌ها را انتخاب کن", 620, "choice", { h: 280, choiceView: "checkboxes", options: ["سیب", "هویج", "پرتقال", "کاهو"] });
      questionControls();
      break;
    case "match": {
      const options = ["دریا", "بیابان", "جنگل"];
      rowChoice("نهنگ", 566, options);
      rowChoice("شتر", 686, options);
      rowChoice("دارکوب", 806, options);
      questionControls();
      break;
    }
    case "order": {
      const options = ["رشد برگ‌ها", "کاشت دانه", "جوانه زدن"];
      rowChoice("مرحلهٔ اول", 566, options);
      rowChoice("مرحلهٔ دوم", 686, options);
      rowChoice("مرحلهٔ سوم", 806, options);
      questionControls();
      break;
    }
    case "two-blanks":
      question("برای هر جای خالی یک کلمه بنویس.");
      objects.push(txt(125, 600, 650, "روزها … در آسمان می‌درخشد.", 31, c.secondary, true, "right"));
      input("جای خالی اول", 644);
      objects.push(txt(125, 767, 650, "در شبِ صاف، … در آسمان می‌بینیم.", 31, c.secondary, true, "right"));
      input("جای خالی دوم", 811);
      questionControls();
      break;
    case "photo":
      frame("تصویر کارت را اضافه کن", 510, "photo", { h: 375 });
      questionControls();
      break;
  }
  return { id, name, hint, page: { id: "edu-" + id, background: c.background as PageBackground, objects }, fields } satisfies Template;
}

export const EDUCATIONAL_TEMPLATES = [
  createTemplate("start", "صفحهٔ شروع", "معرفی فعالیت و دکمهٔ شروع", "آماده‌ای شروع کنیم؟", "به فعالیت امروز خوش اومدی!"),
  createTemplate("finish", "صفحهٔ پایان", "پیام پایانی، بازگشت و دانلود", "آفرین، تموم شد!", "ممنون که تا آخر همراه بودی."),
  createTemplate("student", "اطلاعات دانش‌آموز", "دو فیلد آماده: نام کوچک و کلاس", "اول خودت رو معرفی کن", "برای ادامه، نام کوچک و کلاست رو بنویس."),
  createTemplate("choice", "سؤال چندگزینه‌ای", "یک سؤال و چهار گزینهٔ قابل‌ویرایش", "یک گزینه انتخاب کن", "فقط یکی از گزینه‌ها رو انتخاب کن."),
  createTemplate("blank", "سؤال جای خالی", "یک جمله و جای پاسخ کوتاه", "جمله رو کامل کن", "کلمهٔ درست رو در کادر وارد کن."),
  createTemplate("yes-no", "سؤال بله یا خیر", "دو گزینهٔ قابل لمس", "بله یا خیر؟", "یکی از دو پاسخ را انتخاب کن."),
  createTemplate("true-false", "سؤال درست یا نادرست", "درستی یک جمله را مشخص کن", "درست یا نادرست؟", "جمله را بخوان و درستی آن را مشخص کن."),
  createTemplate("blank-choice", "جای خالی چندگزینه‌ای", "تکمیل جمله با انتخاب یک گزینه", "کدام کلمه جا افتاده؟", "کلمهٔ مناسب را از فهرست انتخاب کن."),
  createTemplate("inline-blank-choice", "جای خالی داخل جمله (انتخابی)", "گزینه دقیقاً در جای خالی متن انتخاب می‌شود", "کدام کلمه جا افتاده؟", "روی جای خالی جمله بزن و کلمهٔ مناسب را انتخاب کن."),
  createTemplate("inline-blank-text", "جای خالی داخل جمله (تایپی)", "تایپ مستقیم روی سه‌نقطه با نشانگر چشمک‌زن", "جمله رو کامل کن", "روی سه‌نقطه بزن و کلمهٔ مناسب را همان‌جا بنویس."),
  createTemplate("short", "سؤال پاسخ کوتاه", "پاسخ در یک کلمه یا عبارت", "پاسخ کوتاه", "جوابت را با یک کلمه یا عبارت بنویس."),
  createTemplate("written", "سؤال تشریحی", "کادر بزرگ‌تر برای چند جمله", "پاسخ تشریحی", "دلیل یا توضیح خودت را بنویس."),
  createTemplate("numeric", "سؤال پاسخ عددی", "فقط رقم فارسی یا انگلیسی پذیرفته می‌شود", "پاسخ عددی", "جوابت را فقط با رقم وارد کن."),
  createTemplate("multi", "سؤال چندپاسخی", "امکان تیک زدن چند گزینه", "چند گزینه انتخاب کن", "همهٔ گزینه‌هایی را که درست می‌دانی علامت بزن."),
  createTemplate("match", "سؤال وصل‌کردنی", "یک انتخاب برای هر ردیف", "جانور و زیستگاه", "زیستگاه مناسب هر جانور را از روبه‌رو انتخاب کن."),
  createTemplate("order", "سؤال ترتیب‌دادنی", "انتخاب جداگانه برای هر مرحله", "ترتیب رشد گیاه", "مرحله‌ها را به‌ترتیب انتخاب کن."),
  createTemplate("two-blanks", "سؤال چند جای خالی", "دو پاسخ متنی مستقل", "جای خالی‌ها", "هر جمله را به‌صورت جداگانه کامل کن."),
  createTemplate("photo", "سؤال پاسخ تصویری", "پاسخ به‌صورت عکس از کار دانش‌آموز", "پاسخ تصویری", "یک برگ بکش و عکس کارت را در قاب بگذار."),
] as const;

export function isEducationalQuestion(id: EducationCategory): boolean {
  return id !== "start" && id !== "finish" && id !== "student";
}

/** A repeated question gets its own inputs; matching navigation buttons can be reused. */
export function bindTemplateFields(pages: { background: PageBackground; objects: SerializedObject[] }[], fields: PosterField[],
  existing: PosterField[], nextId: () => string = () => crypto.randomUUID()) {
  const added: PosterField[] = [];
  const ids = new Map<string, string>();
  for (const field of fields) {
    const b = field.button;
    const reuse = b && existing.find((item) => item.label === field.label && item.kind === "button" && item.showOnPoster && item.button &&
      item.button.caption === b.caption && item.button.target === b.target && item.button.validate === b.validate &&
      item.button.color === b.color && item.button.ink === b.ink);
    const id = reuse ? reuse.id : nextId();
    ids.set(field.id, id);
    if (!reuse) added.push({ ...structuredClone(field), id });
  }
  if (existing.length + added.length > MAX_POSTER_FIELDS) throw new Error("تعداد متغیرهای این پوستر به سقف مجاز رسیده است.");
  function remap(layer: SerializedObject): SerializedObject {
    const mapped = ids.get(String(layer.posterFieldId ?? ""));
    return { ...layer, ...(mapped ? { posterFieldId: mapped } : {}),
      ...(Array.isArray(layer.posterTextBindings) ? { posterTextBindings: layer.posterTextBindings.map(binding => ({ ...binding, fieldId: ids.get(binding.fieldId) ?? binding.fieldId })) } : {}),
      ...(Array.isArray(layer.objects) ? { objects: (layer.objects as SerializedObject[]).map(remap) } : {}) };
  }
  return { pages: pages.map((p) => ({ ...p, objects: p.objects.map(remap) })), fields: added };
}
