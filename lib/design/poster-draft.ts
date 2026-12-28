import { z } from "zod";
import { circle, rect, text } from "./builders";
import { type DesignDoc } from "./types";

export const posterDraftSchema = z.object({
  headline: z.string().trim().min(1).max(56),
  subtitle: z.string().trim().min(1).max(160),
  theme: z.enum(["violet", "green", "warm"]),
});
export type PosterDraft = z.infer<typeof posterDraftSchema>;

export function fromStarter(topic: string): PosterDraft {
  return { headline: topic.trim().slice(0, 56), subtitle: "یاد بگیریم، کشف کنیم و با هم تمرین کنیم!", theme: "violet" };
}

export function draftToPoster(draft: PosterDraft): DesignDoc {
  const tones = {
    violet: ["#211744", "#352569", "#DCD0FF", "#B6A0FF"],
    green: ["#12342E", "#205348", "#D6F4E9", "#93DFBF"],
    warm: ["#FFF1DA", "#FFE0AD", "#3B250E", "#99552C"],
  } as const;
  const [background, panel, ink, accent] = tones[draft.theme];
  return { version: 1, width: 900, height: 1200, posterLayout: "responsive", pages: [{
    id: "p_ai_draft", background, objects: [
      circle(772, 167, 107, panel),
      circle(109, 1028, 63, panel),
      rect(82, 283, 736, 575, panel, { radius: 46, name: "کارت پوستر" }),
      text(145, 180, 610, "پوستر آموزشی", { fontSize: 33, fill: accent, fontWeight: "bold", align: "center" }),
      text(132, 362, 636, draft.headline, { fontSize: draft.headline.length > 32 ? 50 : 64, fill: ink, fontWeight: "bold", align: "center" }),
      text(154, 630, 592, draft.subtitle, { fontSize: 34, fill: ink, align: "center" }),
    ],
  }] };
}
