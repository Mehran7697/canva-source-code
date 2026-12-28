import { describe, expect, it } from "vitest";
import { COUNTER_TEMPLATES, counterTemplateObjects, counterTemplatePreview } from "@/lib/design/counter-templates";
import { PARTICIPANT_COUNTER_TOKEN, applyParticipantCount, hasParticipantCounter } from "@/lib/design/participant-counter";
import { parseDesignDoc, type DesignDoc } from "@/lib/design/types";

describe("counter templates", () => {
  it.each(COUNTER_TEMPLATES)("$name adds editable, live counter layers only", (template) => {
    const original = JSON.stringify(template.objects);
    const objects = counterTemplateObjects(template, 900, 1500);
    const doc: DesignDoc = {version:1,width:900,height:1500,pages:[{id:"start",background:"#FBEFF3",objects:[{type:"Rect",fill:"#FFFFFF"},...objects]}]};
    expect(parseDesignDoc(doc).ok).toBe(true);
    expect(hasParticipantCounter(doc)).toBe(true);
    expect(objects.filter(layer => layer.posterParticipantCounter)).toHaveLength(1);
    expect(objects.find(layer => layer.posterParticipantCounter)?.text).toBe(PARTICIPANT_COUNTER_TOKEN);
    expect(applyParticipantCount(doc,1764).pages[0].objects.find(layer=>layer.posterParticipantCounter)?.text).toBe((1764).toLocaleString("fa-IR"));
    expect(doc.pages[0].background).toBe("#FBEFF3");
    expect(counterTemplatePreview(template).objects.find(layer=>layer.posterParticipantCounter)?.text).toBe((0).toLocaleString("fa-IR"));
    expect(JSON.stringify(template.objects)).toBe(original);
    const landscape = counterTemplateObjects(template, 1200, 400);
    expect(landscape.every(layer=>Number(layer.left)>0 && Number(layer.left)<1200 && Number(layer.top)>0 && Number(layer.top)<400)).toBe(true);
  });
});
