const numbers = new Intl.NumberFormat("fa-IR");
const dates = new Intl.DateTimeFormat("fa-IR", { month: "short", day: "numeric" });

export function formatNumber(value: number): string {
  return numbers.format(value);
}

export function formatShortDate(value: number): string {
  return dates.format(value);
}

export const PERSIAN_FONT = "IRANSansX FaNum";

export function hasPersianText(value: string): boolean {
  return /\p{Script=Arabic}/u.test(value);
}

export function normalizeSearch(value: string): string {
  return value.trim().toLowerCase().replace(/ي|ى/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ");
}

const categories: Record<string, string> = {
  "Instagram Post": "پست اینستاگرام",
  "Instagram Story": "استوری اینستاگرام",
  "Facebook Cover": "کاور فیس‌بوک",
  "YouTube Thumbnail": "کاور یوتیوب",
  Presentation: "ارائه",
  Poster: "پوستر",
  "Business Card": "کارت ویزیت",
  Flyer: "تراکت",
  Resume: "رزومه",
  Logo: "نشان",
  Banner: "بنر",
  Document: "سند",
  "LinkedIn Banner": "بنر لینکدین",
  "X / Twitter Post": "پست ایکس / توییتر",
  Card: "کارت",
  Menu: "منو",
  Invitation: "دعوت‌نامه",
  "Email Header": "سربرگ ایمیل",
  "Podcast Cover": "کاور پادکست",
  "Sans serif": "بدون سریف",
  Display: "نمایشی",
  Serif: "سریف",
  Script: "دست‌نویس",
  Persian: "فارسی",
};

export function categoryLabel(name: string): string {
  return categories[name] ?? name;
}
