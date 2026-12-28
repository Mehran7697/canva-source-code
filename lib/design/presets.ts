export type SizePreset = { id: string; name: string; width: number; height: number; group: string };

export const SIZE_PRESETS: SizePreset[] = [
  { id: "ig-post", name: "پست اینستاگرام", width: 1080, height: 1080, group: "Social" },
  { id: "ig-story", name: "استوری اینستاگرام", width: 1080, height: 1920, group: "Social" },
  { id: "x-post", name: "پست ایکس / توییتر", width: 1600, height: 900, group: "Social" },
  { id: "fb-cover", name: "کاور فیس‌بوک", width: 1640, height: 624, group: "Social" },
  { id: "li-banner", name: "بنر لینکدین", width: 1584, height: 396, group: "Social" },
  { id: "yt-thumb", name: "کاور یوتیوب", width: 1280, height: 720, group: "Video" },
  { id: "presentation", name: "ارائه (۱۶:۹)", width: 1920, height: 1080, group: "کسب‌وکار" },
  { id: "business-card", name: "کارت ویزیت", width: 1050, height: 600, group: "کسب‌وکار" },
  { id: "a4", name: "سند A4", width: 1240, height: 1754, group: "Print" },
  { id: "letter-flyer", name: "تراکت (Letter)", width: 1275, height: 1650, group: "Print" },
  { id: "poster", name: "پوستر (۱۸ × ۲۴)", width: 1800, height: 2400, group: "Print" },
  { id: "logo", name: "نشان", width: 1000, height: 1000, group: "Brand" },
];

export function presetById(id: string): SizePreset | undefined {
  return SIZE_PRESETS.find((p) => p.id === id);
}
