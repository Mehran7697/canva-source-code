import { circle, ellipse, line, path, rect, regularPolygon, SHAPE_PATHS, star, text as buildText, triangle, type TextOptions } from "./builders";
import { hasPersianText, PERSIAN_FONT } from "@/lib/i18n";
import { newPageId, type DesignDoc, type PageBackground, type SerializedObject } from "./types";

export type TemplatePage = { background: PageBackground; objects: SerializedObject[] };

export type Template = {
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  tags: string[];
  pages: TemplatePage[];
};

function text(x: number, y: number, width: number, content: string, options: TextOptions) {
  const fontFamily = hasPersianText(content) ? PERSIAN_FONT : options.fontFamily;
  return buildText(x, y, width, content, { ...options, fontFamily });
}

const grad = (angle: number, ...colors: string[]): PageBackground => ({
  type: "linear",
  angle,
  stops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
});

export const TEMPLATES: Template[] = [
  {
    id: "summer-sale",
    name: "فروش تابستانی",
    category: "Instagram Post",
    width: 1080,
    height: 1080,
    tags: ["sale", "promo", "retail", "summer"],
    pages: [
      {
        background: "#FFF4E0",
        objects: [
          circle(860, 220, 300, "#FFB347", { name: "Sun" }),
          circle(180, 940, 220, "#FF7A59", { opacity: 0.85 }),
          text(90, 300, 900, "تابستان", { fontSize: 190, fontFamily: "Bebas Neue", fill: "#1F2A44", charSpacing: 60 }),
          text(90, 480, 900, "حراج", { fontSize: 300, fontFamily: "Bebas Neue", fill: "#FF5A36" }),
          rect(90, 820, 420, 96, "#1F2A44", { radius: 48 }),
          text(90, 846, 420, "تا ۵۰٪ تخفیف", { fontSize: 40, fontFamily: "Montserrat", fontWeight: "bold", fill: "#FFFFFF", align: "center", charSpacing: 80 }),
          text(560, 850, 440, "فقط این آخر هفته", { fontSize: 28, fontFamily: "Inter", fill: "#1F2A44" }),
        ],
      },
    ],
  },
  {
    id: "minimal-quote",
    name: "نقل‌قول مینیمال",
    category: "Instagram Post",
    width: 1080,
    height: 1080,
    tags: ["quote", "minimal", "inspiration"],
    pages: [
      {
        background: "#F5F1EA",
        objects: [
          text(120, 160, 840, "“", { fontSize: 260, fontFamily: "Playfair Display", fill: "#C08552", align: "center" }),
          text(140, 420, 800, "ساده بساز، اثرگذار طراحی کن.", { fontSize: 84, fontFamily: "Playfair Display", fill: "#2B2B2B", align: "center", lineHeight: 1.15 }),
          line(440, 740, 640, 740, "#C08552", 3),
          text(140, 790, 800, "— یک طراح", { fontSize: 30, fontFamily: "Montserrat", fill: "#6B6B6B", align: "center", charSpacing: 200 }),
        ],
      },
    ],
  },
  {
    id: "launch-story",
    name: "معرفی محصول",
    category: "Instagram Story",
    width: 1080,
    height: 1920,
    tags: ["launch", "tech", "app", "story"],
    pages: [
      {
        background: grad(160, "#1B1464", "#6A3093", "#E94E77"),
        objects: [
          circle(900, 300, 360, "#FFFFFF", { opacity: 0.08 }),
          circle(160, 1500, 420, "#FFFFFF", { opacity: 0.06 }),
          text(100, 260, 880, "معرفی", { fontSize: 44, fontFamily: "Space Grotesk", fill: "#FFD6E0", charSpacing: 300 }),
          text(100, 360, 880, "نوا\nنسخهٔ ۲", { fontSize: 190, fontFamily: "Space Grotesk", fontWeight: "bold", fill: "#FFFFFF", lineHeight: 0.95 }),
          rect(100, 900, 880, 560, "#FFFFFF", { radius: 48, opacity: 0.12 }),
          text(160, 970, 760, "همگام‌سازی سریع\nجست‌وجوی هوشمند\nحالت تاریک", { fontSize: 64, fontFamily: "Inter", fill: "#FFFFFF", lineHeight: 1.5 }),
          rect(100, 1620, 880, 140, "#FFFFFF", { radius: 70 }),
          text(100, 1660, 880, "برای امتحان کردن صفحه را به بالا بکش", { fontSize: 52, fontFamily: "Inter", fontWeight: "bold", fill: "#6A3093", align: "center" }),
        ],
      },
    ],
  },
  {
    id: "pitch-deck",
    name: "ارائهٔ استارتاپ",
    category: "Presentation",
    width: 1920,
    height: 1080,
    tags: ["presentation", "pitch", "business", "slides"],
    pages: [
      {
        background: "#0F172A",
        objects: [
          rect(0, 0, 760, 1080, "#2563EB"),
          circle(760, 540, 260, "#0F172A"),
          circle(760, 540, 180, "#F59E0B"),
          text(1060, 330, 760, "راه روشن", { fontSize: 120, fontFamily: "Poppins", fontWeight: "bold", fill: "#FFFFFF" }),
          text(1060, 500, 760, "انرژی محلی و مقرون‌به‌صرفه برای همه", { fontSize: 52, fontFamily: "Inter", fill: "#CBD5E1", lineHeight: 1.3 }),
          text(1060, 760, 760, "دور سرمایه‌گذاری بذر • ۲۰۲۶", { fontSize: 30, fontFamily: "Inter", fontWeight: "bold", fill: "#F59E0B", charSpacing: 200 }),
        ],
      },
      {
        background: "#FFFFFF",
        objects: [
          text(140, 120, 1640, "مسئله", { fontSize: 96, fontFamily: "Poppins", fontWeight: "bold", fill: "#0F172A" }),
          rect(140, 300, 500, 560, "#EFF6FF", { radius: 32 }),
          rect(710, 300, 500, 560, "#EFF6FF", { radius: 32 }),
          rect(1280, 300, 500, 560, "#EFF6FF", { radius: 32 }),
          text(200, 380, 380, "۴۲٪", { fontSize: 120, fontFamily: "Poppins", fontWeight: "bold", fill: "#2563EB" }),
          text(200, 560, 380, "از خانواده‌ها هزینهٔ\nانرژی بیشتری می‌پردازند", { fontSize: 40, fontFamily: "Inter", fill: "#334155", lineHeight: 1.3 }),
          text(770, 380, 380, "۳ برابر", { fontSize: 120, fontFamily: "Poppins", fontWeight: "bold", fill: "#2563EB" }),
          text(770, 560, 380, "نوسان قیمت\nاز سال ۲۰۲۰", { fontSize: 40, fontFamily: "Inter", fill: "#334155", lineHeight: 1.3 }),
          text(1340, 380, 380, "0", { fontSize: 120, fontFamily: "Poppins", fontWeight: "bold", fill: "#2563EB" }),
          text(1340, 560, 380, "ابزار موجود\nبرای مستأجران", { fontSize: 40, fontFamily: "Inter", fill: "#334155", lineHeight: 1.3 }),
        ],
      },
      {
        background: "#2563EB",
        objects: [
          text(140, 380, 1640, "سپاس", { fontSize: 160, fontFamily: "Poppins", fontWeight: "bold", fill: "#FFFFFF", align: "center" }),
          text(140, 620, 1640, "hello@brightpath.example", { fontSize: 48, fontFamily: "Inter", fill: "#DBEAFE", align: "center" }),
        ],
      },
    ],
  },
  {
    id: "yt-tutorial",
    name: "کاور ویدئوی آموزشی",
    category: "YouTube Thumbnail",
    width: 1280,
    height: 720,
    tags: ["youtube", "video", "thumbnail", "tutorial"],
    pages: [
      {
        background: "#FFE14D",
        objects: [
          rect(0, 520, 1280, 200, "#111111"),
          star(1080, 180, 140, "#FF3B30", { angle: 12 }),
          text(1000, 140, 160, "جدید", { fontSize: 56, fontFamily: "Bebas Neue", fill: "#FFFFFF", align: "center", angle: 12 }),
          text(70, 80, 900, "آموزش\nCSS GRID", { fontSize: 190, fontFamily: "Bebas Neue", fill: "#111111", lineHeight: 0.9 }),
          text(70, 565, 1140, "در ۱۰ دقیقه", { fontSize: 110, fontFamily: "Bebas Neue", fill: "#FFE14D", charSpacing: 40 }),
        ],
      },
    ],
  },
  {
    id: "event-poster",
    name: "پوستر شب جَز",
    category: "Poster",
    width: 1800,
    height: 2400,
    tags: ["event", "music", "poster", "concert"],
    pages: [
      {
        background: "#14213D",
        objects: [
          circle(900, 900, 640, "#FCA311"),
          circle(900, 900, 460, "#14213D"),
          circle(900, 900, 300, "#E5E5E5", { opacity: 0.12 }),
          text(150, 1640, 1500, "شب جَز", { fontSize: 260, fontFamily: "Oswald", fontWeight: "bold", fill: "#FFFFFF", align: "center", charSpacing: 80 }),
          text(150, 1960, 1500, "جمعه • ساعت ۲۱ • تالار آبی", { fontSize: 72, fontFamily: "Oswald", fill: "#FCA311", align: "center", charSpacing: 120 }),
          text(150, 2140, 1500, "اجرای زندهٔ گروه چهار نفره • ورود تا ساعت ۱۰ رایگان است", { fontSize: 52, fontFamily: "Inter", fill: "#E5E5E5", align: "center" }),
        ],
      },
    ],
  },
  {
    id: "business-card-classic",
    name: "کارت ویزیت کلاسیک",
    category: "Business Card",
    width: 1050,
    height: 600,
    tags: ["business", "card", "contact", "professional"],
    pages: [
      {
        background: "#FFFFFF",
        objects: [
          rect(0, 0, 18, 600, "#0E7C66"),
          text(90, 150, 800, "آرمان نوری", { fontSize: 72, fontFamily: "Playfair Display", fontWeight: "bold", fill: "#1A1A1A" }),
          text(90, 250, 800, "معمار منظر", { fontSize: 34, fontFamily: "Inter", fill: "#0E7C66", charSpacing: 60 }),
          line(90, 330, 360, 330, "#D0D5D3", 2),
          text(90, 370, 800, "+1 (555) 014-2290\nalex@greenline.example\ngreenline.example", { fontSize: 28, fontFamily: "Inter", fill: "#4A4A4A", lineHeight: 1.5 }),
        ],
      },
      {
        background: "#0E7C66",
        objects: [
          regularPolygon(525, 260, 90, 6, "#FFFFFF", { opacity: 0.95 }),
          text(225, 400, 600, "استودیو خط سبز", { fontSize: 40, fontFamily: "Montserrat", fontWeight: "bold", fill: "#FFFFFF", align: "center", charSpacing: 300 }),
        ],
      },
    ],
  },
  {
    id: "bakery-flyer",
    name: "تراکت افتتاح نانوایی",
    category: "Flyer",
    width: 1275,
    height: 1650,
    tags: ["flyer", "food", "bakery", "opening"],
    pages: [
      {
        background: "#FBEDE3",
        objects: [
          path(637, 470, 760, 640, SHAPE_PATHS.arch, "#E8A87C"),
          circle(637, 520, 170, "#FBEDE3"),
          star(637, 520, 110, "#E8A87C", { points: 8, inner: 80 }),
          text(100, 880, 1075, "افتتاحیه", { fontSize: 130, fontFamily: "Dancing Script", fontWeight: "bold", fill: "#7A3E2A", align: "center" }),
          text(100, 1060, 1075, "نانوایی برگ و گندم", { fontSize: 54, fontFamily: "Montserrat", fontWeight: "bold", fill: "#3D2B1F", align: "center", charSpacing: 200 }),
          rect(287, 1200, 700, 4, "#7A3E2A"),
          text(100, 1250, 1075, "شنبه • ساعت ۸\nقهوهٔ رایگان برای ۵۰ مهمان اول", { fontSize: 44, fontFamily: "Inter", fill: "#3D2B1F", align: "center", lineHeight: 1.5 }),
        ],
      },
    ],
  },
  {
    id: "resume-clean",
    name: "رزومهٔ ساده",
    category: "Document",
    width: 1240,
    height: 1754,
    tags: ["resume", "cv", "document", "career"],
    pages: [
      {
        background: "#FFFFFF",
        objects: [
          rect(0, 0, 1240, 300, "#1E293B"),
          text(90, 90, 1060, "آرش رضایی", { fontSize: 88, fontFamily: "Montserrat", fontWeight: "bold", fill: "#FFFFFF", charSpacing: 120 }),
          text(90, 200, 1060, "طراح محصول • jordan@lee.example", { fontSize: 30, fontFamily: "Inter", fill: "#CBD5E1" }),
          text(90, 380, 1060, "سوابق کاری", { fontSize: 32, fontFamily: "Montserrat", fontWeight: "bold", fill: "#2563EB", charSpacing: 200 }),
          text(90, 450, 1060, "طراح ارشد محصول — فیلدنوت (از ۲۰۲۲)", { fontSize: 34, fontFamily: "Inter", fontWeight: "bold", fill: "#0F172A" }),
          text(90, 505, 1060, "بازطراحی ویرایشگر موبایل و رشد ۱۸٪ بازگشت هفتگی\nطراحی و نگه‌داری سامانهٔ طراحی چندسکویی", { fontSize: 28, fontFamily: "Inter", fill: "#475569", lineHeight: 1.5 }),
          text(90, 660, 1060, "طراح محصول — اوربیت (۲۰۱۹ تا ۲۰۲۲)", { fontSize: 34, fontFamily: "Inter", fontWeight: "bold", fill: "#0F172A" }),
          text(90, 715, 1060, "طراحی مسیر شروع برای ۲ میلیون کاربر و آزمون هفتگی کاربردپذیری", { fontSize: 28, fontFamily: "Inter", fill: "#475569", lineHeight: 1.5 }),
          text(90, 860, 1060, "مهارت‌ها", { fontSize: 32, fontFamily: "Montserrat", fontWeight: "bold", fill: "#2563EB", charSpacing: 200 }),
          text(90, 930, 1060, "طراحی تعامل • نمونه‌سازی • پژوهش • دسترس‌پذیری", { fontSize: 28, fontFamily: "Inter", fill: "#475569" }),
          text(90, 1060, 1060, "تحصیلات", { fontSize: 32, fontFamily: "Montserrat", fontWeight: "bold", fill: "#2563EB", charSpacing: 200 }),
          text(90, 1130, 1060, "کارشناسی ارتباط تصویری — دانشگاه هنر", { fontSize: 28, fontFamily: "Inter", fill: "#475569" }),
        ],
      },
    ],
  },
  {
    id: "brand-logo",
    name: "نشان حروفی",
    category: "Logo",
    width: 1000,
    height: 1000,
    tags: ["logo", "brand", "monogram"],
    pages: [
      {
        background: "#FFFFFF",
        objects: [
          circle(500, 420, 230, "#111827"),
          text(270, 300, 460, "ک", { fontSize: 240, fontFamily: "Playfair Display", fontWeight: "bold", fill: "#FBBF24", align: "center" }),
          text(100, 700, 800, "گروه کِسترل", { fontSize: 64, fontFamily: "Montserrat", fontWeight: "bold", fill: "#111827", align: "center", charSpacing: 250 }),
          text(100, 800, 800, "تأسیس ۲۰۲۶", { fontSize: 28, fontFamily: "Inter", fill: "#6B7280", align: "center", charSpacing: 400 }),
        ],
      },
    ],
  },
  {
    id: "webinar-banner",
    name: "بنر وبینار",
    category: "LinkedIn Banner",
    width: 1584,
    height: 396,
    tags: ["linkedin", "banner", "webinar", "event"],
    pages: [
      {
        background: grad(90, "#0F766E", "#14B8A6"),
        objects: [
          circle(1400, 200, 260, "#FFFFFF", { opacity: 0.1 }),
          circle(1250, 360, 120, "#FFFFFF", { opacity: 0.1 }),
          text(80, 90, 1000, "وبینار رایگان: گسترش تیم طراحی", { fontSize: 64, fontFamily: "Poppins", fontWeight: "bold", fill: "#FFFFFF" }),
          text(80, 200, 1000, "پنج‌شنبه • ساعت ۱۶ • ثبت‌نام در events.example", { fontSize: 34, fontFamily: "Inter", fill: "#CCFBF1" }),
        ],
      },
    ],
  },
  {
    id: "birthday-card",
    name: "تبریک تولد",
    category: "Instagram Post",
    width: 1080,
    height: 1080,
    tags: ["birthday", "celebration", "card", "party"],
    pages: [
      {
        background: grad(135, "#FDE68A", "#FBCFE8"),
        objects: [
          star(180, 200, 60, "#F472B6"),
          star(900, 160, 40, "#A78BFA"),
          star(940, 880, 70, "#F59E0B"),
          circle(150, 900, 50, "#60A5FA"),
          path(540, 330, 180, 160, SHAPE_PATHS.heart, "#EC4899"),
          text(90, 460, 900, "تولدت\nمبارک!", { fontSize: 170, fontFamily: "Lobster", fill: "#7C2D12", align: "center", lineHeight: 1 }),
          text(90, 860, 900, "سال تازهٔ زندگی‌ات پر از شادی", { fontSize: 40, fontFamily: "Poppins", fill: "#7C2D12", align: "center" }),
        ],
      },
    ],
  },
  {
    id: "fitness-promo",
    name: "کلاس ورزشی",
    category: "Facebook Cover",
    width: 1640,
    height: 624,
    tags: ["fitness", "gym", "cover", "sport"],
    pages: [
      {
        background: "#111111",
        objects: [
          triangle(980, 0, 900, 624, "#D7FF3A", { angle: 0 }),
          rect(1180, 0, 460, 624, "#D7FF3A"),
          text(90, 150, 900, "هر روز\nورزش کن", { fontSize: 150, fontFamily: "Bebas Neue", fill: "#FFFFFF", lineHeight: 0.92 }),
          text(90, 470, 900, "تمرین تناوبی • یوگا • قدرتی — جلسهٔ اول رایگان", { fontSize: 36, fontFamily: "Oswald", fill: "#D7FF3A", charSpacing: 120 }),
          ellipse(1380, 312, 150, 150, "#111111"),
          text(1230, 270, 300, "ثبت‌نام", { fontSize: 80, fontFamily: "Bebas Neue", fill: "#D7FF3A", align: "center" }),
        ],
      },
    ],
  },
  {
    id: "tech-announcement",
    name: "معرفی قابلیت جدید",
    category: "X / Twitter Post",
    width: 1600,
    height: 900,
    tags: ["tech", "announcement", "product", "update"],
    pages: [
      {
        background: "#F8FAFC",
        objects: [
          rect(80, 80, 1440, 740, "#FFFFFF", { radius: 36, shadow: { color: "rgba(15,23,42,0.12)", blur: 40, offsetY: 12 } }),
          rect(160, 170, 180, 56, "#EEF2FF", { radius: 28 }),
          text(160, 184, 180, "جدید", { fontSize: 26, fontFamily: "Inter", fontWeight: "bold", fill: "#4F46E5", align: "center", charSpacing: 200 }),
          text(160, 280, 1000, "نظرهای هم‌زمان در دسترس‌اند.", { fontSize: 104, fontFamily: "Inter", fontWeight: "bold", fill: "#0F172A", lineHeight: 1.05 }),
          text(160, 560, 900, "روی بوم نظر بده، همکاران را نام ببر و گفت‌وگوهای تکمیل‌شده را ببند.", { fontSize: 36, fontFamily: "Inter", fill: "#475569", lineHeight: 1.4 }),
          path(1300, 380, 260, 240, SHAPE_PATHS.bubble, "#4F46E5"),
        ],
      },
    ],
  },
  {
    id: "podcast-cover",
    name: "کاور پادکست",
    category: "Podcast Cover",
    width: 1400,
    height: 1400,
    tags: ["podcast", "audio", "show", "cover"],
    pages: [{ background: grad(135, "#17153B", "#433D8B"), objects: [
      circle(1120, 280, 310, "#C8ACD6", { opacity: 0.28 }),
      circle(200, 1160, 400, "#C8ACD6", { opacity: 0.18 }),
      text(100, 160, 1200, "ساعت", { fontSize: 140, fontFamily: "Space Grotesk", fontWeight: "bold", fill: "#FFFFFF" }),
      text(100, 320, 1200, "خلاقیت", { fontSize: 210, fontFamily: "Space Grotesk", fontWeight: "bold", fill: "#F1D9FF" }),
      line(100, 650, 1300, 650, "#C8ACD6", 8),
      text(100, 900, 1200, "آدم‌ها، ایده‌ها و داستانِ ساختن", { fontSize: 52, fontFamily: "Inter", fill: "#FFFFFF" }),
      text(100, 1140, 1200, "قسمت تازه هر سه‌شنبه", { fontSize: 38, fontFamily: "Montserrat", fill: "#E8C8FA", charSpacing: 180 }),
    ] }],
  },
  {
    id: "restaurant-menu",
    name: "منوی کافه",
    category: "Menu",
    width: 1240,
    height: 1754,
    tags: ["restaurant", "food", "cafe", "menu"],
    pages: [{ background: "#FFF9F1", objects: [
      rect(48, 48, 1144, 1658, "#FFF9F1", { stroke: "#915C41", strokeWidth: 4 }),
      text(140, 130, 960, "کافهٔ کنج", { fontSize: 78, fontFamily: "Playfair Display", fontWeight: "bold", fill: "#4B3428", align: "center" }),
      text(140, 255, 960, "تازه • محلی • با دقت آماده‌شده", { fontSize: 24, fontFamily: "Montserrat", fill: "#915C41", align: "center", charSpacing: 140 }),
      line(200, 340, 1040, 340, "#915C41", 3),
      text(140, 400, 960, "صبحانه", { fontSize: 62, fontFamily: "Playfair Display", fill: "#4B3428" }),
      text(140, 510, 960, "نان و آووکادو\nاملت سبزیجات\nپنکیک توت", { fontSize: 34, fontFamily: "Inter", fill: "#604C3E", lineHeight: 2 }),
      text(140, 900, 960, "نوشیدنی‌ها", { fontSize: 62, fontFamily: "Playfair Display", fill: "#4B3428" }),
      text(140, 1010, 960, "اسپرسو\nلاتهٔ سرد\nلیموناد تازه", { fontSize: 34, fontFamily: "Inter", fill: "#604C3E", lineHeight: 2 }),
      text(140, 1510, 960, "پیشنهاد ویژهٔ امروز را بپرسید", { fontSize: 30, fontFamily: "Dancing Script", fill: "#915C41", align: "center" }),
    ] }],
  },
  {
    id: "wedding-invitation",
    name: "دعوت‌نامهٔ عروسی",
    category: "Invitation",
    width: 1200,
    height: 1800,
    tags: ["wedding", "invitation", "celebration", "event"],
    pages: [{ background: "#F8F5EF", objects: [
      rect(60, 60, 1080, 1680, "#F8F5EF", { stroke: "#8B9875", strokeWidth: 3 }),
      circle(600, 340, 170, "#DDE4CF", { opacity: 0.8 }),
      text(180, 550, 840, "با همراهی خانواده‌هایمان", { fontSize: 42, fontFamily: "Playfair Display", fill: "#596648", align: "center" }),
      text(120, 750, 960, "آوا و نوید", { fontSize: 110, fontFamily: "Dancing Script", fill: "#34402D", align: "center" }),
      text(180, 1020, 840, "شما را به جشن ازدواجشان دعوت می‌کنند", { fontSize: 30, fontFamily: "Montserrat", fill: "#596648", align: "center", charSpacing: 130 }),
      line(380, 1140, 820, 1140, "#8B9875", 3),
      text(180, 1240, 840, "شنبه • ساعت ۱۶", { fontSize: 42, fontFamily: "Playfair Display", fill: "#34402D", align: "center" }),
      text(180, 1370, 840, "خانه‌باغ\nسالن اصلی", { fontSize: 30, fontFamily: "Montserrat", fill: "#596648", align: "center", lineHeight: 1.5 }),
    ] }],
  },
  {
    id: "real-estate-flyer",
    name: "آگهی ملک",
    category: "Flyer",
    width: 1275,
    height: 1650,
    tags: ["real estate", "property", "listing", "home"],
    pages: [{ background: "#F2F5F4", objects: [
      rect(0, 0, 1275, 180, "#174D48"),
      text(85, 55, 1100, "بازدید از ملک", { fontSize: 88, fontFamily: "Montserrat", fontWeight: "bold", fill: "#FFFFFF", charSpacing: 110 }),
      rect(85, 260, 1105, 610, "#C6D9D3", { radius: 20 }),
      text(140, 470, 1000, "عکس ملک را اضافه کن", { fontSize: 58, fontFamily: "Playfair Display", fill: "#174D48", align: "center" }),
      text(85, 970, 1100, "جایی برای زندگی", { fontSize: 76, fontFamily: "Playfair Display", fill: "#174D48" }),
      text(85, 1110, 1100, "۳ اتاق • ۲ حمام • ۱۷۲ مترمربع", { fontSize: 38, fontFamily: "Montserrat", fill: "#43746B", charSpacing: 80 }),
      text(85, 1250, 1100, "خیابان نمونه • پلاک ۱۲۳", { fontSize: 43, fontFamily: "Inter", fill: "#284844" }),
      rect(85, 1410, 1105, 120, "#174D48", { radius: 20 }),
      text(85, 1442, 1105, "هماهنگی بازدید", { fontSize: 45, fontFamily: "Montserrat", fontWeight: "bold", fill: "#FFFFFF", align: "center" }),
    ] }],
  },
  {
    id: "newsletter-header",
    name: "سربرگ خبرنامه",
    category: "Email Header",
    width: 1200,
    height: 600,
    tags: ["email", "newsletter", "header", "marketing"],
    pages: [{ background: grad(90, "#FFE8D6", "#FCD5CE"), objects: [
      circle(1040, 110, 170, "#F08080", { opacity: 0.55 }),
      circle(180, 530, 220, "#F6AA8B", { opacity: 0.6 }),
      text(80, 130, 1040, "خبرنامهٔ هفتگی", { fontSize: 100, fontFamily: "Playfair Display", fontWeight: "bold", fill: "#553027" }),
      text(80, 330, 1040, "ایده‌هایی تازه برای هفته‌ای خلاقانه", { fontSize: 46, fontFamily: "Inter", fill: "#754D40" }),
      line(80, 470, 1120, 470, "#754D40", 3),
    ] }],
  },
  {
    id: "thank-you-card",
    name: "کارت سپاس",
    category: "Card",
    width: 1500,
    height: 1050,
    tags: ["thank you", "gratitude", "card", "note"],
    pages: [{ background: "#E8F1EE", objects: [
      rect(55, 55, 1390, 940, "#E8F1EE", { stroke: "#4D8878", strokeWidth: 3 }),
      circle(1210, 190, 180, "#A8D5C8", { opacity: 0.8 }),
      circle(260, 820, 230, "#A8D5C8", { opacity: 0.8 }),
      text(140, 300, 1220, "سپاس", { fontSize: 180, fontFamily: "Dancing Script", fill: "#275F52", align: "center" }),
      text(220, 630, 1060, "از مهربانی‌ات ممنونم.", { fontSize: 54, fontFamily: "Playfair Display", fill: "#3D6A5E", align: "center" }),
    ] }],
  },
];

export const TEMPLATE_CATEGORIES = Array.from(new Set(TEMPLATES.map((t) => t.category)));

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function templateToDoc(template: Template): DesignDoc {
  return {
    version: 1,
    width: template.width,
    height: template.height,
    pages: template.pages.map((p) => ({ id: newPageId(), background: p.background, objects: structuredClone(p.objects) })),
  };
}
