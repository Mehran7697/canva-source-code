import { circle, line, polygon, rect, text } from "./builders";
import type { DesignDoc, PosterField, SerializedObject } from "./types";

export const FESTIVAL_QUESTIONS = [
  { id: "style", title: "پوسترت چه سبکی داشته باشه؟", label: "سبک", options: [
    { id: "minimal", label: "ساده", hint: "خلوت و روشن" },
    { id: "playful", label: "شاد", hint: "درشت و پرانرژی" },
    { id: "classic", label: "کلاسیک", hint: "منظم با حاشیهٔ باریک" },
  ] },
  { id: "color", title: "کدوم رنگ رو دوست داری؟", label: "رنگ", options: [
    { id: "purple", label: "بنفش", hint: "یاسی و بنفش پررنگ" },
    { id: "green", label: "سبز", hint: "نعنایی و سبز پررنگ" },
  ] },
  { id: "image", title: "چه تصویری روی پوستر باشه؟", label: "تصویر", options: [
    { id: "book", label: "کتاب", hint: "یک کتاب باز" },
    { id: "pencil", label: "مداد", hint: "یک مداد درشت" },
  ] },
  { id: "layout", title: "تیتر کجای پوستر باشه؟", label: "چیدمان", options: [
    { id: "top", label: "تیتر بالا", hint: "اول تیتر، بعد تصویر" },
    { id: "middle", label: "تیتر وسط", hint: "اول تصویر، تیتر وسط پوستر" },
  ] },
] as const;

type Question = (typeof FESTIVAL_QUESTIONS)[number];
export type FestivalQuestionId = Question["id"];
export type FestivalChoices = Partial<Record<FestivalQuestionId, string>>;

const PALETTES = [
  { paper: "#f5edff", ink: "#32155f", accent: "#6d31bc", soft: "#dec7fa", white: "#fffaff" },
  { paper: "#e5f7ec", ink: "#0d3a2f", accent: "#147152", soft: "#b6e6cd", white: "#fafffb" },
] as const;

export const FESTIVAL_WIDTH = 900;
export const FESTIVAL_HEIGHT = 1200;

export function makeFestivalResult(choices: FestivalChoices) {
  const indices = FESTIVAL_QUESTIONS.map((question) => question.options.findIndex((option) => option.id === choices[question.id]));
  if (indices.some((index) => index < 0)) return null;
  const [style, color, picture, layout] = indices;
  const order = ((style * 2 + color) * 2 + picture) * 2 + layout + 1;
  const resultId = `r${String(order).padStart(2, "0")}`;
  const palette = PALETTES[color];
  const titleY = layout === 0 ? 236 : 600;
  const illustrationY = layout === 0 ? 685 : 370;
  const figure = style === 1 ? 1.15 : style === 2 ? 0.9 : 1;
  const left = 450;
  const pt = (x: number, y: number) => ({ x: x * figure, y: y * figure });
  const illustration: SerializedObject[] = [circle(left, illustrationY, 170 * figure, palette.soft)];

  if (picture === 0) {
    illustration.push(
      polygon(left - 76 * figure, illustrationY, [pt(-76,-62),pt(2,-72),pt(76,-45),pt(76,72),pt(2,45),pt(-76,56)], palette.white, { stroke: palette.accent, strokeWidth: 7 }),
      polygon(left + 76 * figure, illustrationY, [pt(-76,-45),pt(-2,-72),pt(76,-62),pt(76,56),pt(-2,45),pt(-76,72)], palette.white, { stroke: palette.accent, strokeWidth: 7 }),
      line(left, illustrationY - 43 * figure, left, illustrationY + 68 * figure, palette.accent, 7),
      ...[-20, 15].flatMap((y) => [
        line(left-120*figure, illustrationY+y*figure, left-38*figure, illustrationY+(y+7)*figure, palette.accent, 5),
        line(left+38*figure, illustrationY+(y+7)*figure, left+120*figure, illustrationY+y*figure, palette.accent, 5),
      ]),
    );
  } else {
    illustration.push(
      polygon(left, illustrationY, [pt(-113,53),pt(51,-111),pt(111,-51),pt(-53,113)], palette.accent),
      polygon(left-98*figure, illustrationY+98*figure, [pt(-35,35),pt(-17,-44),pt(44,17)], palette.white, { stroke: palette.ink, strokeWidth: 5 }),
      polygon(left-118*figure, illustrationY+118*figure, [pt(-13,13),pt(-7,-16),pt(16,7)], palette.ink),
      line(left-60*figure, illustrationY+53*figure, left+44*figure, illustrationY-51*figure, palette.white, 7),
    );
  }

  const decor = style === 1 ? [
    circle(104, illustrationY - 105, 18, palette.accent),
    circle(799, illustrationY + 95, 13, palette.accent),
    line(108, 913, 146, 875, palette.accent, 11),
    line(758, 823, 794, 861, palette.accent, 11),
  ] : style === 2 ? [
    rect(52, 48, 796, 1104, "transparent", { radius: 34, stroke: palette.accent, strokeWidth: 3 }),
    rect(66, 62, 768, 1076, "transparent", { radius: 28, stroke: palette.soft, strokeWidth: 4 }),
  ] : [line(124, 987, 776, 987, palette.soft, 3)];

  const page = {
    id: "book-festival-result", background: palette.paper,
    objects: [
      ...decor.map((object) => ({ ...object, festivalPart: choices.style })),
      { ...rect(284, 100, 332, 66, palette.accent, { radius: 33 }), festivalPart: "caption" },
      { ...text(290, 111, 320, "یک جشن برای کتاب‌دوست‌ها", { fontSize: 24, fill: palette.white, align: "center", fontWeight: "bold" }), festivalPart: "caption" },
      ...illustration.map((object) => ({ ...object, festivalPart: choices.image })),
      { ...text(100, titleY, 700, "جشنوارهٔ کتاب", { fontSize: style === 1 ? 106 : style === 2 ? 80 : 88, fill: palette.ink, align: "center", fontWeight: "bold", name: "تیتر نتیجه" }), festivalPart: "headline" },
      { ...text(134, titleY + 146, 632, "هر کتاب، یک دنیای تازه", { fontSize: 36, fill: palette.ink, align: "center", name: "زیرتیتر نتیجه" }), festivalPart: "subtitle" },
      { ...text(114, 1024, 672, "بخوان، خیال‌پردازی کن، داستانت را بساز", { fontSize: 29, fill: palette.ink, align: "center" }), festivalPart: "footer" },
    ],
  };
  const doc: DesignDoc = { version: 1, width: FESTIVAL_WIDTH, height: FESTIVAL_HEIGHT, pages: [page] };
  return {
    order, doc,
    data: {
      schema_version: 1,
      template_id: "book-festival",
      answers: Object.fromEntries(FESTIVAL_QUESTIONS.map((question, i) => [question.id, question.options[indices[i]].id])),
      result_id: resultId,
    },
  };
}

/** Edit the real pages and layers; the four preset rules remain fixed in this sample. */
export function createFestivalEditorDocument(): DesignDoc {
  const fields: PosterField[] = [];
  const c = PALETTES[0];
  const control = (x: number, width: number, caption: string, target: string, validate = false, secondary = false): SerializedObject => {
    const id = crypto.randomUUID();
    const color = secondary ? c.soft : c.accent;
    const ink = secondary ? c.ink : c.white;
    fields.push({ id, label: caption, kind: "button", options: [], required: false, showOnPoster: true, button: { caption, target, validate, color, ink } });
    return { type: "Group", left: x + width / 2, top: 1120, width, height: 84, name: caption, posterFieldId: id,
      objects: [
        rect(-width / 2, -42, width, 84, color, { radius: 24, name: "__posterButtonBackground" }),
        text(-width * 0.44, -22, width * 0.88, caption, { fontSize: 33, fill: ink, align: "center", fontWeight: "bold", name: "__posterButtonCaption" }),
      ] };
  };
  const questionIds: string[] = [];
  const pages: DesignDoc["pages"] = FESTIVAL_QUESTIONS.map((question, index) => {
    const id = crypto.randomUUID();
    questionIds.push(id);
    fields.push({ id, label: question.label, kind: "choice", options: question.options.map((option) => option.label), required: true, showOnPoster: true });
    const objects = [
      circle(763, 152, 100, c.soft), circle(106, 921, 66, c.soft),
      rect(286, 145, 328, 64, c.soft, { radius: 32, name: "نشان مرحله" }),
      text(300, 158, 300, `انتخاب ${["۱", "۲", "۳", "۴"][index]} از ۴`, { fontSize: 30, fill: c.ink, align: "center", fontWeight: "bold" }),
      text(72, 299, 756, question.title, { name: "متن سؤال", fontSize: 55, fill: c.ink, fontWeight: "bold", align: "center" }),
      text(105, 480, 690, "یک گزینه انتخاب کن تا به مرحلهٔ بعد بری.", { name: "راهنمای سؤال", fontSize: 32, fill: c.ink, align: "center" }),
      rect(104, 626, 692, 120, c.white, { radius: 26, stroke: c.soft, strokeWidth: 4, name: "پس‌زمینهٔ پاسخ" }),
      { ...text(143, 649, 614, question.label, { fontSize: 39, fill: c.ink, align: "center", name: "کادر انتخاب " + question.label }), posterFieldId: id },
      control(index === 0 ? 206 : 116, index === 0 ? 488 : 410, index === 3 ? "ساخت پوستر" : "بعدی", "next", true),
      ...(index ? [control(548, 236, "قبلی", "previous", false, true)] : []),
    ];
    return { id: crypto.randomUUID(), name: question.label, background: c.paper, objects };
  });
  const primary = festivalReference();
  const resultPage = primary.doc.pages[0];
  function alternates(choices: FestivalChoices, part: string) {
    return festivalReference(choices).doc.pages[0].objects.filter((object) => object.festivalPart === part)
      .map((object) => ({ ...object, visible: false }));
  }
  pages.push({
    id: resultPage.id, name: "نتیجهٔ جشنوارهٔ کتاب", background: resultPage.background,
    objects: [
      ...resultPage.objects,
      ...alternates({ style: "playful" }, "playful"),
      ...alternates({ style: "classic" }, "classic"),
      ...alternates({ image: "pencil" }, "pencil"),
      control(116, 410, "دانلود پوستر", "download"),
      control(548, 236, "قبلی", "previous", false, true),
    ],
  });
  return { version: 1, width: FESTIVAL_WIDTH, height: FESTIVAL_HEIGHT, pages, posterFields: fields,
    bookFestival: { pageId: resultPage.id, questionIds: [questionIds[0], questionIds[1], questionIds[2], questionIds[3]] } };
}

function festivalReference(overrides: FestivalChoices = {}) {
  return makeFestivalResult({ style: "minimal", color: "purple", image: "book", layout: "top", ...overrides })!;
}

export function festivalChoicesFromEntries(doc: DesignDoc, entries: Record<string, string>): FestivalChoices | null {
  if (!doc.bookFestival || !doc.pages.some((page) => page.id === doc.bookFestival?.pageId)) return null;
  const choices: FestivalChoices = {};
  for (const [index, question] of FESTIVAL_QUESTIONS.entries()) {
    const id = doc.bookFestival.questionIds[index];
    const field = doc.posterFields?.find((candidate) => candidate.id === id && candidate.kind === "choice");
    if (!field || field.options.length !== question.options.length) return null;
    const selected = question.options[field.options.indexOf(entries[id])];
    if (!selected) return null;
    choices[question.id] = selected.id;
  }
  return choices;
}

export function applyFestivalResult(doc: DesignDoc, choices: FestivalChoices): DesignDoc {
  if (!doc.bookFestival) return doc;
  const generated = makeFestivalResult(choices);
  if (!generated) return doc;
  const baseline = festivalReference().doc.pages[0];
  const variant = generated.doc.pages[0];
  const baseColors = PALETTES[0];
  const nextColors = PALETTES[choices.color === "green" ? 1 : 0];
  const remap = (color: unknown) => {
    const name = (Object.keys(baseColors) as (keyof typeof baseColors)[]).find((key) => baseColors[key] === color);
    return name ? nextColors[name] : color;
  };
  const titleChanged = (part: string) => {
    const from = baseline.objects.find((object) => object.festivalPart === part);
    const to = variant.objects.find((object) => object.festivalPart === part);
    return { y: Number(to?.top) - Number(from?.top), size: Number(to?.fontSize) / Number(from?.fontSize) };
  };
  function transform(layer: SerializedObject, grouped = false): SerializedObject {
    if (Array.isArray(layer.objects)) return { ...layer, objects: (layer.objects as SerializedObject[]).map((child) => transform(child, true)) };
    const part = layer.festivalPart;
    if (typeof part !== "string") return layer;
    const next: SerializedObject = { ...layer, fill: remap(layer.fill), stroke: remap(layer.stroke) };
    if (["minimal", "playful", "classic"].includes(part)) next.visible = part === choices.style;
    if (part === "book" || part === "pencil") {
      next.visible = part === choices.image;
      if (!grouped && choices.layout === "middle") next.top = Number(layer.top) - 315 * doc.height / FESTIVAL_HEIGHT;
    }
    if (!grouped && (part === "headline" || part === "subtitle")) {
      const diff = titleChanged(part);
      next.top = Number(layer.top) + diff.y * doc.height / FESTIVAL_HEIGHT;
      next.fontSize = Number(layer.fontSize) * diff.size;
    }
    return next;
  }
  return { ...doc, pages: doc.pages.map((page) => page.id !== doc.bookFestival?.pageId ? page : {
    ...page, background: page.background === baseColors.paper ? nextColors.paper : page.background,
    objects: page.objects.map((object) => transform(object)),
  }) };
}
