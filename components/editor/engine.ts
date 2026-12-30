"use client";

import { ActiveSelection, Canvas, FabricImage, FabricObject, Group, IText, Point, Rect, Textbox, filters, type TPointerEventInfo } from "fabric";
import { loadFonts } from "@/lib/design/fonts";
import { MAX_OBJECTS_PER_PAGE, MAX_POSTER_FIELDS, newPageId, posterFieldSchema, type DesignDoc, type PageBackground, type PageData, type PageTransitionKind, type PosterField, type SerializedObject } from "@/lib/design/types";
import { buttonFrameWithColors, canBindPosterField, canInsertPosterText, canTypePosterText, posterButtonFrameColor, type PosterTextBinding } from "@/lib/design/poster-fields";
import { type PosterButtonAction } from "@/lib/design/navigation";
import { scaleObjects } from "@/lib/design/scale";
import { inlineChoiceAsText } from "@/lib/design/focused-campaign";
import { planLayerOrder, type LayerOrderDirection } from "@/lib/design/layer-order";
import { editorRenderDensity } from "@/lib/design/render-quality";
import { enableRtlTextCaret } from "./rtl-text-caret";
import { drawChoicePreviews } from "./choice-preview";
import { ICONS, SHAPES } from "./elements";
import { ICON_GROUPS } from "./icon-catalog";
import { PERSIAN_FONT } from "@/lib/i18n";
import { freshDragBounds, snapAxis, type SnapAnchor } from "@/lib/design/drag-snap";
import { bindTemplateFields } from "@/lib/design/educational-templates";
import { isGuidedEvent, guidedInsertionIndex, canRemoveGuidedPage, canMoveGuidedPage, fieldsAfterRemovingPages, newGuidedContentPage, stageForEducation, validGuidedRule, type GuidedRule } from "@/lib/design/guided-event";
import type { EducationCategory } from "@/lib/design/educational-templates";
import { applyLockState, backgroundFill, collectFonts, configureFabric, enlivenSafe, SERIALIZE_PROPS, uid } from "./fabric-setup";

export type TextProps = {
  fontFamily: string;
  fontSize: number;
  fontWeight: string | number;
  fontStyle: string;
  underline: boolean;
  linethrough: boolean;
  textAlign: string;
  direction: "ltr" | "rtl";
  lineHeight: number;
  charSpacing: number;
};

export type SelectionGeometryKey = "width" | "height" | "x" | "y" | "angle";
export type SelectionGeometry = Record<SelectionGeometryKey, number>;

export type SelectionInfo = {
  geometry: SelectionGeometry | null;
  layerId?: string;
  generatedButton?: { caption: string; ink: string };
  elementKind?: "icon"|"shape"|"line";
  elementName?: string;
  canLabel?: boolean;
  elementLabel?: { text:string; color:string; fontSize:number };
  count: number;
  type: string;
  locked: boolean;
  clickTarget?: string;
  checkInputs?: boolean;
  showValue?: boolean;
  posterFieldId?: string;
  posterTextInput?: boolean;
  posterTextBindings?: PosterTextBinding[];
  isGroup: boolean;
  isMulti: boolean;
  isText: boolean;
  editingText?: boolean;
  canGroup?: boolean;
  isImage: boolean;
  isLine: boolean;
  fill: string | null;
  background: string | null;
  stroke: string | null;
  strokeWidth: number;
  opacity: number;
  radius: number | null;
  shadow: boolean;
  text: (TextProps & { content: string }) | null;
  box: { x: number; y: number; width: number; height: number; angle: number };
};

export type LayerInfo = { id: string; name: string; type: string; locked: boolean; visible: boolean; selected: boolean; background?: boolean };

export type PageInfo = { id: string; name?: string; background: PageBackground; data: PageData };

export type EngineState = {
  ready: boolean;
  width: number;
  height: number;
  zoom: number;
  activePage: number;
  pages: PageInfo[];
  selection: SelectionInfo | null;
  posterFields: PosterField[];
  posterLayout?: DesignDoc["posterLayout"];
  layers: LayerInfo[];
  canUndo: boolean;
  canRedo: boolean;
  revision: number;
};

export type AlignMode = "left" | "center" | "right" | "top" | "middle" | "bottom";

type Snapshot = { width: number; height: number; active: number; pages: PageData[]; posterFields: PosterField[]; posterLayout?: DesignDoc["posterLayout"]; bookFestival?: DesignDoc["bookFestival"]; storyPoster?: DesignDoc["storyPoster"] };

type Guide = { axis: "x" | "y"; pos: number };

const HISTORY_LIMIT = 100;
const PASTE_OFFSET = 24;

function stripOrigin(objects: SerializedObject[]): SerializedObject[] {
  const origin = typeof location !== "undefined" ? location.origin : "";
  return objects.map((o) => {
    const next: SerializedObject = { ...o };
    if (typeof next.src === "string" && origin && next.src.startsWith(origin)) next.src = next.src.slice(origin.length);
    if (Array.isArray(next.objects)) next.objects = stripOrigin(next.objects as SerializedObject[]);
    return next;
  });
}

function serialize(obj: FabricObject): SerializedObject {
  return stripOrigin([obj.toObject(SERIALIZE_PROPS) as SerializedObject])[0];
}

function typeOf(obj: FabricObject): string {
  return (obj.constructor as typeof FabricObject).type?.toLowerCase() ?? obj.type.toLowerCase();
}

const ELEMENT_LABEL_NAME="__focusedElementLabel";
const SHAPE_NAMES=new Set(SHAPES.map(item=>item.label));
const ICON_NAMES=new Set([...ICONS.map(item=>item.label),...ICON_GROUPS.flatMap(group=>group.items.map(item=>item.label))]);
function elementKindOf(object: FabricObject): SelectionInfo["elementKind"] {
  if (object.elementKind) return object.elementKind;
  const type=typeOf(object);
  if(type==="line")return "line";
  if(object instanceof Group && object.name && ICON_NAMES.has(object.name) && object.getObjects().every(child=>child.name===object.name))return "icon";
  if(type==="path" && object.name && ICON_NAMES.has(object.name) && !SHAPE_NAMES.has(object.name))return "icon";
  if(["rect","circle","ellipse","triangle","polygon","polyline","path"].includes(type))return "shape";
  return undefined;
}
function labelOf(object: FabricObject): Textbox|undefined {
  return object instanceof Group ? object.getObjects().find((child):child is Textbox=>child instanceof Textbox && child.name===ELEMENT_LABEL_NAME) : undefined;
}
function canLabelElement(object:FabricObject):boolean {
  const kind=elementKindOf(object);
  return !object.locked && !object.posterFieldId && !object.posterTextInput && !object.posterTextBindings?.length && !object.posterParticipantCounter && (kind==="shape"||kind==="icon") && object.width>0 && object.height>0;
}
function iconColorOf(object:FabricObject):string|null {
  if(object instanceof Group){for(const child of object.getObjects())if(child.name!==ELEMENT_LABEL_NAME){const color=iconColorOf(child);if(color)return color;}return null;}
  for(const color of [object.stroke,object.fill])if(typeof color==="string"&&/^#[a-f0-9]{3,8}$/i.test(color))return color;
  return null;
}
function labelDefaultColor(object:FabricObject):string {
  const fillOf=(o:FabricObject):string|null=>{
    if(o.name===ELEMENT_LABEL_NAME)return null;
    if(o instanceof Group){for(const child of o.getObjects()){const fill=fillOf(child);if(fill)return fill;}return null;}
    return typeof o.fill==="string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(o.fill)?o.fill:null;
  };
  const raw=fillOf(object);
  if(!raw)return "#111827";
  const hex=raw.length===4?raw.slice(1).split("").map(c=>c+c).join(""):raw.slice(1);
  const [red,green,blue]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
  return .299*red+.587*green+.114*blue<145?"#ffffff":"#111827";
}
function solidColor(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

// Preserve Fabric's native click-to-deselect and marquee selection behavior.
class EditorCanvas extends Canvas {
  // Use Fabric’s own Retina pipeline so hit testing, controls and transforms stay in logical coordinates.
  private displayDensity?: number;
  private choicePreview?: (ctx:CanvasRenderingContext2D,object:FabricObject)=>void;

  setChoicePreview(draw:(ctx:CanvasRenderingContext2D,object:FabricObject)=>void):void { this.choicePreview=draw; }

  // Render the live choice artwork immediately after its own frame, respecting layer order.
  override _renderObjects(ctx:CanvasRenderingContext2D, objects:FabricObject[]):void {
    if (ctx!==this.getContext() || !this.choicePreview) { super._renderObjects(ctx,objects); return; }
    for (const object of objects) if (object) {
      object.render(ctx);
      if (object.posterFieldId || object instanceof Group) this.choicePreview(ctx,object);
    }
  }

  override getRetinaScaling(): number {
    return this.enableRetinaScaling ? this.displayDensity ?? super.getRetinaScaling() : 1;
  }

  setRenderDimensions(width: number, height: number): void {
    const previous = this.getRetinaScaling();
    const density = editorRenderDensity(width, height, super.getRetinaScaling());
    this.displayDensity = density;
    if (this.getWidth() !== width || this.getHeight() !== height || previous !== density) {
      this.setDimensions({ width, height });
      // Fabric also allocates a separate pixel hit-test canvas using this ratio.
      if (previous !== density) this.setTargetFindTolerance(this.targetFindTolerance);
    } else this.calcOffset();
  }

}

/**
 * Owns the Fabric canvas and the multi-page document. React subscribes to a
 * compact immutable state snapshot; all mutations go through methods here.
 */
export class EditorEngine {
  readonly canvas: EditorCanvas;
  private width: number;
  private height: number;
  private pages: PageData[];
  private posterFields: PosterField[];
  private posterLayout?: DesignDoc["posterLayout"];
  private bookFestival?: DesignDoc["bookFestival"];
  private storyPoster?: DesignDoc["storyPoster"];
  private active = 0;
  private zoom = 1;
  private focusedLayout = false;
  private past: string[] = [];
  private future: string[] = [];
  private current = "";
  private loading = false;
  private loadToken = 0;
  private backgroundRequest = 0;
  private clipboard: SerializedObject[] = [];
  private guides: Guide[] = [];
  private snapCache: { target: FabricObject; xs: number[]; ys: number[]; xAnchor?: SnapAnchor; yAnchor?: SnapAnchor } | null = null;
  private listeners = new Set<() => void>();
  private state: EngineState;
  private revision = 0;
  private disposed = false;
  private onDocChange: () => void;

  constructor(el: HTMLCanvasElement, doc: DesignDoc, onDocChange: () => void) {
    configureFabric();
    this.width = doc.width;
    this.height = doc.height;
    this.pages = doc.pages.map((p) => ({ ...p, objects: p.objects.map((o) => ({ ...o })) }));
    this.posterFields = doc.posterFields ?? [];
    this.posterLayout = doc.posterLayout;
    this.bookFestival = doc.bookFestival;
    this.storyPoster = doc.storyPoster;
    this.onDocChange = onDocChange;
    this.canvas = new EditorCanvas(el, {
      width: doc.width,
      height: doc.height,
      enableRetinaScaling: true,
      preserveObjectStacking: true,
      renderOnAddRemove: false,
      stopContextMenu: true,
      fireRightClick: false,
      selectionColor: "rgba(124, 58, 237, 0.08)",
      selectionBorderColor: "#7c3aed",
      selectionLineWidth: 1,
      controlsAboveOverlay: true,
    });
    this.canvas.setChoicePreview((ctx,object)=>drawChoicePreviews(ctx,[object],this.posterFields,Boolean(this.pages[this.active]?.flowRole)));
    this.state = this.buildState(false);
    this.bindEvents();
  }

  async init(): Promise<void> {
    await this.loadPage(this.active);
    this.current = this.snapshot();
    this.emit(true);
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
    void this.canvas.dispose();
  }

  // ---------------------------------------------------------------- state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): EngineState => this.state;

  private emit(ready = this.state.ready): void {
    if (this.disposed) return;
    this.state = this.buildState(ready);
    for (const l of this.listeners) l();
  }

  private buildState(ready: boolean): EngineState {
    const activeIds = new Set(this.canvas.getActiveObjects().map((o) => o.id));
    const layers = this.canvas
      .getObjects()
      .map((o) => ({
        id: o.id ?? "",
        name: o.name || typeOf(o),
        type: typeOf(o),
        locked: !!o.locked,
        visible: o.visible !== false,
        selected: activeIds.has(o.id),
        background: o.pageBackgroundImage === true,
      }))
      .reverse();
    return {
      ready,
      width: this.width,
      height: this.height,
      zoom: this.zoom,
      activePage: this.active,
      pages: this.pages.map((p) => ({ id: p.id, name: p.name, background: p.background, data: p })),
      selection: this.selectionInfo(),
      posterFields: this.posterFields,
      posterLayout: this.posterLayout,
      layers,
      canUndo: this.past.length > 0,
      canRedo: this.future.length > 0,
      revision: this.revision,
    };
  }

  private selectionInfo(): SelectionInfo | null {
    const active = this.canvas.getActiveObject();
    if (!active) return null;
    const objects = this.canvas.getActiveObjects();
    const isMulti = active instanceof ActiveSelection;
    const first = isMulti ? objects[0] : active;
    const leaf = first instanceof Group && !(first instanceof ActiveSelection) ? first.getObjects()[0] ?? first : first;
    const isText = !isMulti && active instanceof IText;
    const button = !isMulti && this.posterFields.find((field) => field.id === active.posterFieldId && field.kind === "button")?.button;
    const frameColor = button && active instanceof Group ? posterButtonFrameColor({
      type: active.type,
      objects: active.getObjects().map((child) => ({ type: child.type, name: child.name, fill: child.fill })),
    }) : undefined;
    const buttonCaption = !isMulti && active instanceof Group ? active.getObjects().find((child) =>
      child instanceof IText && child.name === "__posterButtonCaption") : undefined;
    const box = active.getBoundingRect();
    const kind = !isMulti ? elementKindOf(active) : undefined;
    const label = !isMulti ? labelOf(active) : undefined;
    return {
      layerId: isMulti ? undefined : active.id,
      geometry: isMulti ? null : {
        x: box.left, y: box.top, width: Math.abs(active.width * active.scaleX),
        height: Math.abs(active.height * active.scaleY), angle: active.angle ?? 0,
      },
      generatedButton: buttonCaption instanceof IText
        ? { caption: buttonCaption.text, ink: solidColor(buttonCaption.fill) ?? "#25123a" } : undefined,
      elementKind:kind,
      elementName:!isMulti?active.name:undefined,
      canLabel:!isMulti&&canLabelElement(active),
      elementLabel:label?{text:label.text,color:solidColor(label.fill)??"#111827",fontSize:label.fontSize}:undefined,
      count: objects.length,
      type: isMulti ? "selection" : typeOf(active),
      locked: objects.length > 0 && objects.every((o) => o.locked),
      clickTarget: active.clickTarget,
      checkInputs: active.checkInputs,
      showValue: active.showValue,
      posterFieldId: !isMulti && this.posterFields.some((field) => field.id === active.posterFieldId) ? active.posterFieldId : undefined,
      posterTextInput: isText ? active.posterTextInput : undefined,
      posterTextBindings: isText ? active.posterTextBindings : undefined,
      isGroup: !isMulti && active instanceof Group,
      isMulti,
      isText,
      editingText: isText && (active as IText).isEditing,
      canGroup: isMulti && objects.every(o=>!o.locked&&!o.posterFieldId&&!o.clickTarget&&!o.posterTextInput&&!o.posterTextBindings?.length&&!o.posterParticipantCounter),
      isImage: !isMulti && active instanceof FabricImage,
      isLine: !isMulti && typeOf(active) === "line",
      fill: frameColor || (button && button.color) || (kind==="icon"?iconColorOf(active):null) || solidColor(leaf?.fill),
      background:solidColor(active.backgroundColor),
      stroke: solidColor(leaf?.stroke),
      strokeWidth: leaf?.strokeWidth ?? 0,
      opacity: active.opacity ?? 1,
      radius: !isMulti && kind!=="icon" && typeOf(leaf) === "rect" ? ((leaf as FabricObject & { rx?: number }).rx ?? 0) : null,
      shadow: !!first?.shadow,
      text: isText
        ? {
            content: (active as IText).text,
            fontFamily: (active as IText).fontFamily,
            fontSize: (active as IText).fontSize,
            fontWeight: (active as IText).fontWeight,
            fontStyle: (active as IText).fontStyle,
            underline: (active as IText).underline,
            linethrough: (active as IText).linethrough,
            textAlign: (active as IText).textAlign,
            direction: (active as IText).direction === "rtl" ? "rtl" : "ltr",
            lineHeight: (active as IText).lineHeight,
            charSpacing: (active as IText).charSpacing,
          }
        : null,
      box: { x: box.left, y: box.top, width: box.width, height: box.height, angle: active.angle ?? 0 },
    };
  }

  // ---------------------------------------------------------------- events

  private bindEvents(): void {
    const c = this.canvas;
    c.on("object:modified", () => this.commit());
    c.on("text:editing:entered", () => this.emit());
    c.on("text:editing:exited", () => this.commit());
    c.on("text:changed", () => this.emit());
    const selectionChanged = () => { const object=c.getActiveObject(); if (object) this.applyFocusedLayout(object); this.emit(); };
    c.on("selection:created", selectionChanged);
    c.on("selection:updated", selectionChanged);
    c.on("selection:cleared", () => this.emit());
    c.on("before:transform", () => { this.snapCache = null; this.guides = []; });
    c.on("object:moving", (e) => this.snap(e.target));
    c.on("object:scaling", () => this.emit());
    c.on("object:resizing", () => this.emit());
    c.on("object:rotating", () => this.emit());
    c.on("mouse:up", (event) => {
      // A click in ordinary text places a real Fabric caret. Moving or dragging a
      // resize handle must never activate editing.
      const target=event.target;
      if(this.focusedLayout&&event.isClick&&target instanceof IText&&target.editable&&!target.isEditing&&!event.transform?.corner&&!("button" in event.e&&event.e.button!==0)){
        queueMicrotask(()=>{
          if(!this.focusedLayout||this.loading||this.disposed||target.isEditing||!target.editable||c.getActiveObject()!==target)return;
          target.setCursorByClick(event.e);
          target.enterEditing(event.e);
          c.requestRenderAll();
        });
      }
      this.snapCache = null;
      if (this.guides.length) {
        this.guides = [];
        c.requestRenderAll();
      }
    });
    c.on("after:render", ({ ctx }) => {
      this.drawGuides(ctx);
    });
  }

  private snap(target: FabricObject): void {
    if (!this.snapCache || this.snapCache.target !== target) {
      const moving = new Set(this.canvas.getActiveObjects());
      moving.add(target);
      const xs = [0, this.width / 2, this.width];
      const ys = [0, this.height / 2, this.height];
      for (const o of this.canvas.getObjects()) {
        if (moving.has(o) || o.visible === false) continue;
        const b = o.getBoundingRect();
        xs.push(b.left, b.left + b.width / 2, b.left + b.width);
        ys.push(b.top, b.top + b.height / 2, b.top + b.height);
      }
      this.snapCache = { target, xs: [...new Set(xs)], ys: [...new Set(ys)] };
    }
    // Fabric fires object:moving before updating aCoords. Refresh the bounds
    // at this event's actual pointer position, not the previous drawn frame.
    const b = freshDragBounds(target);
    const x = snapAxis([b.left, b.left + b.width / 2, b.left + b.width], this.snapCache.xs, this.zoom, this.snapCache.xAnchor, target.lockMovementX);
    const y = snapAxis([b.top, b.top + b.height / 2, b.top + b.height], this.snapCache.ys, this.zoom, this.snapCache.yAnchor, target.lockMovementY);
    this.snapCache.xAnchor = x.anchor;
    this.snapCache.yAnchor = y.anchor;
    if (x.delta || y.delta) {
      // Apply canvas-space changes in the correct coordinate plane.
      target.setXY(target.getXY().add(new Point(x.delta, y.delta)));
      target.setCoords();
    }
    const nb = target.getBoundingRect();
    const eps = 0.5;
    const guides: Guide[] = [];
    for (const e of [nb.left, nb.left + nb.width / 2, nb.left + nb.width]) {
      if (this.snapCache.xs.some((x) => Math.abs(x - e) < eps)) guides.push({ axis: "x", pos: e });
    }
    for (const e of [nb.top, nb.top + nb.height / 2, nb.top + nb.height]) {
      if (this.snapCache.ys.some((y) => Math.abs(y - e) < eps)) guides.push({ axis: "y", pos: e });
    }
    this.guides = guides;
  }

  private drawGuides(ctx: CanvasRenderingContext2D): void {
    if (!this.guides.length) return;
    const vpt = this.canvas.viewportTransform;
    ctx.save();
    ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
    ctx.strokeStyle = "#ec4899";
    ctx.lineWidth = 1 / this.zoom;
    ctx.setLineDash([4 / this.zoom, 3 / this.zoom]);
    ctx.beginPath();
    for (const g of this.guides) {
      if (g.axis === "x") {
        ctx.moveTo(g.pos, 0);
        ctx.lineTo(g.pos, this.height);
      } else {
        ctx.moveTo(0, g.pos);
        ctx.lineTo(this.width, g.pos);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------- history & persistence

  private flush(): void {
    if (this.loading) return;
    // Canvas-level serialization realizes active-selection transforms, so selected
    // objects are saved in page coordinates rather than relative to the selection.
    const { objects } = this.canvas.toObject(SERIALIZE_PROPS) as { objects: SerializedObject[] };
    this.pages = this.pages.map((p, i) => {
      if(i!==this.active)return p;
      const next={...p,objects:stripOrigin(objects)};
      if(p.focusedTextOrder){const ids=next.objects.filter(o=>typeof o.text==="string"&&typeof o.id==="string").map(o=>String(o.id));next.focusedTextOrder=[...p.focusedTextOrder.filter(id=>ids.includes(id)),...ids.filter(id=>!p.focusedTextOrder!.includes(id))];}
      return next;
    });
  }

  private snapshot(): string {
    const snap: Snapshot = { width: this.width, height: this.height, active: this.active, pages: this.pages, posterFields: this.posterFields, posterLayout: this.posterLayout, bookFestival: this.bookFestival, storyPoster: this.storyPoster };
    return JSON.stringify(snap);
  }

  /** Records the current canvas into the document and history. */
  commit(): void {
    if (this.loading || this.disposed) return;
    this.flush();
    const snap = this.snapshot();
    if (snap !== this.current) {
      this.past.push(this.current);
      if (this.past.length > HISTORY_LIMIT) this.past.shift();
      this.future = [];
      this.current = snap;
      this.revision++;
      this.onDocChange();
    }
    this.emit();
  }

  private async restore(serialized: string): Promise<void> {
    const snap = JSON.parse(serialized) as Snapshot;
    this.width = snap.width;
    this.height = snap.height;
    this.pages = snap.pages;
    this.posterFields = snap.posterFields;
    this.posterLayout = snap.posterLayout;
    this.bookFestival = snap.bookFestival;
    this.storyPoster = snap.storyPoster;
    this.active = Math.min(snap.active, snap.pages.length - 1);
    this.current = serialized;
    this.revision++;
    this.applyZoom();
    await this.loadPage(this.active);
    this.onDocChange();
    this.emit();
  }

  async undo(): Promise<void> {
    if (this.loading || this.disposed) return;
    this.exitEditing();
    const prev = this.past.pop();
    if (prev === undefined) return;
    this.future.push(this.current);
    await this.restore(prev);
  }

  async redo(): Promise<void> {
    if (this.loading || this.disposed) return;
    this.exitEditing();
    const next = this.future.pop();
    if (next === undefined) return;
    this.past.push(this.current);
    await this.restore(next);
  }

  toDoc(): DesignDoc {
    this.flush();
    return {
      version: 1,
      width: this.width,
      height: this.height,
      pages: this.pages,
      ...(this.posterFields.length > 0 ? { posterFields: this.posterFields } : {}),
      ...(this.posterLayout ? { posterLayout: this.posterLayout } : {}),
      ...(this.bookFestival ? { bookFestival: this.bookFestival } : {}),
      ...(this.storyPoster ? { storyPoster: this.storyPoster } : {}),
    };
  }

  /** Replaces the whole document (e.g. restoring a saved version); undoable. */
  async replaceDoc(doc: DesignDoc): Promise<void> {
    this.flush();
    this.past.push(this.current);
    this.future = [];
    this.width = doc.width;
    this.height = doc.height;
    this.pages = doc.pages;
    this.posterFields = doc.posterFields ?? [];
    this.posterLayout = doc.posterLayout;
    this.bookFestival = doc.bookFestival;
    this.storyPoster = doc.storyPoster;
    this.active = 0;
    this.applyZoom();
    await this.loadPage(0);
    this.current = this.snapshot();
    this.revision++;
    this.onDocChange();
    this.emit();
  }

  /** Applies a saved remote revision without treating it as a local edit. */
  async syncRemoteDoc(doc: DesignDoc): Promise<void> {
    this.width = doc.width;
    this.height = doc.height;
    this.pages = doc.pages;
    this.posterFields = doc.posterFields ?? [];
    this.posterLayout = doc.posterLayout;
    this.bookFestival = doc.bookFestival;
    this.storyPoster = doc.storyPoster;
    this.active = Math.min(this.active, doc.pages.length - 1);
    this.past = [];
    this.future = [];
    this.applyZoom();
    await this.loadPage(this.active);
    this.current = this.snapshot();
    this.revision++;
    this.emit();
  }

  getPage(index: number): PageData {
    if (index === this.active) this.flush();
    return this.pages[index];
  }

  get defaultPageTransition(): PageTransitionKind {
    return this.storyPoster ? "dissolve" : "none";
  }

  get pageCount(): number {
    return this.pages.length;
  }

  get activeIndex(): number {
    return this.active;
  }

  get size(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  // ---------------------------------------------------------------- pages

  private async loadPage(index: number): Promise<void> {
    const token = ++this.loadToken;
    this.loading = true;
    const page = this.pages[index];
    await loadFonts(collectFonts(page.objects));
    const objects = await enlivenSafe(page.objects);
    if (token !== this.loadToken || this.disposed) return;
    const c = this.canvas;
    c.discardActiveObject();
    c.remove(...c.getObjects());
    for (const o of objects) this.prepare(o);
    if (objects.length) c.add(...objects);
    c.backgroundColor = backgroundFill(page.background, this.width, this.height);
    this.guides = [];
    this.snapCache = null;
    this.loading = false;
    if (isGuidedEvent(this.pages)) this.flush();
    c.requestRenderAll();
  }

  private prepare(obj: FabricObject): void {
    if (!obj.id) obj.id = uid();
    if(obj instanceof IText)enableRtlTextCaret(obj);
    applyLockState(obj);
    this.applyFocusedLayout(obj);
  }

  /** Campaign canvas uses the existing interactive Fabric controls and document. */
  setFocusedLayout(enabled: boolean): void {
    if (this.focusedLayout === enabled || this.disposed) return;
    this.deselect();
    this.focusedLayout = enabled;
    this.canvas.selection = true;
    this.canvas.selectionKey = "shiftKey";
    for (const object of this.canvas.getObjects()) {
      applyLockState(object);
      this.applyFocusedLayout(object);
    }
    this.canvas.requestRenderAll();
  }

  private applyFocusedLayout(object: FabricObject): void {
    if (!this.focusedLayout) return;
    if(object instanceof IText)enableRtlTextCaret(object);
    // These interaction-only flags are not part of SERIALIZE_PROPS or Fabric's artwork JSON.
    object.hasControls = !object.locked && !(object instanceof IText && object.isEditing);
    if (object instanceof IText) object.editable = !object.locked && !object.posterFieldId && !object.clickTarget && !object.posterTextBindings?.length && !object.posterParticipantCounter && !object.posterComputed;
  }

  async gotoPage(index: number): Promise<void> {
    if (index < 0 || index >= this.pages.length || index === this.active) return;
    this.exitEditing();
    this.flush();
    this.active = index;
    await this.loadPage(index);
    this.current = this.snapshot();
    this.emit();
  }

  async addPage(afterIndex = this.active, page?: PageData): Promise<void> {
    this.flush();
    const bg = this.pages[this.active]?.background ?? "#ffffff";
    const guided = isGuidedEvent(this.pages);
    afterIndex = guidedInsertionIndex(this.pages, afterIndex);
    const newPage: PageData = guided ? newGuidedContentPage({width:this.width,height:this.height}) : page ?? { id: newPageId(), background: typeof bg === "string" ? "#ffffff" : bg, objects: [] };
    this.pages = [...this.pages.slice(0, afterIndex + 1), newPage, ...this.pages.slice(afterIndex + 1)];
    this.active = afterIndex + 1;
    await this.loadPage(this.active);
    this.commit();
  }

  async duplicatePage(index = this.active): Promise<void> {
    if (isGuidedEvent(this.pages)) return;
    const source = this.getPage(index);
    const objects = (JSON.parse(JSON.stringify(source.objects)) as SerializedObject[]).map((o) => ({ ...o, id: uid() }));
    await this.addPage(index, { ...source, transitionFrom: undefined, id: newPageId(), objects });
  }

  async deletePage(index = this.active): Promise<void> {
    if (!canRemoveGuidedPage(this.pages, index)) return;
    this.flush();
    const guided = isGuidedEvent(this.pages);
    let remaining = this.pages.filter((_, i) => i !== index);
    if (guided) {
      this.posterFields = fieldsAfterRemovingPages(this.posterFields, [this.pages[index]], remaining);
      remaining = remaining.map((p,i) => ({...p,flowRule:validGuidedRule(remaining,this.posterFields,i,p.flowRule)}));
    }
    this.pages = remaining;
    this.active = Math.max(0, Math.min(index === this.active ? index - (index > 0 ? 1 : 0) : this.active - (index < this.active ? 1 : 0), this.pages.length - 1));
    await this.loadPage(this.active);
    this.commit();
  }

  movePage(from: number, to: number): void {
    if (from === to || to < 0 || to >= this.pages.length) return;
    if (!canMoveGuidedPage(this.pages,from,to)) throw new Error("این جابه‌جایی ترتیب شروع، پایان یا شرط‌های مسیر را خراب می‌کند.");
    this.flush();
    const activeId = this.pages[this.active].id;
    const next = [...this.pages];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    this.pages = next;
    this.active = next.findIndex((p) => p.id === activeId);
    this.commit();
  }

  setPageTransition(fromId: string, toId: string, kind: PageTransitionKind): void {
    if (this.loading || this.disposed) return;
    const index = this.pages.findIndex(page => page.id === toId);
    if (index < 1 || this.pages[index - 1].id !== fromId) return;
    const page = this.pages[index];
    if (page.transitionFrom?.pageId === fromId && page.transitionFrom.kind === kind) return;
    this.pages = this.pages.map((item, i) => i === index ? { ...page, transitionFrom: { pageId: fromId, kind } } : item);
    this.commit();
  }

  setGuidedRule(pageId: string, rule?: GuidedRule): void {
    if(this.loading || this.disposed || !isGuidedEvent(this.pages)) return;
    this.flush();
    const index=this.pages.findIndex(p=>p.id===pageId);
    if(index<0 || index===this.pages.length-1) return;
    const valid=validGuidedRule(this.pages,this.posterFields,index,rule);
    this.pages=this.pages.map((p,i)=>i===index?{...p,flowRule:valid}:p);
    this.commit();
  }

  renamePage(index: number, name: string): void {
    this.flush();
    this.pages = this.pages.map((p, i) => (i === index ? { ...p, name: name.slice(0, 120) || undefined } : p));
    this.commit();
  }

  setBackground(bg: PageBackground): void {
    ++this.backgroundRequest;
    this.removePageBackgroundImage();
    this.flush();
    this.pages = this.pages.map((p, i) => (i === this.active ? { ...p, background: bg } : p));
    this.canvas.backgroundColor = backgroundFill(bg, this.width, this.height);
    this.canvas.requestRenderAll();
    this.commit();
  }

  /**
   * Inserts template pages after the active page (replacing it when empty),
   * scaling them to this design's size.
   */
  async applyTemplatePages(pages: { id?: string; background: PageBackground; objects: SerializedObject[] }[],
    size: { width: number; height: number }, fields: PosterField[] = []): Promise<void> {
    if (this.loading || this.disposed || !pages.length) throw new Error("صبر کن تا صفحه آماده شود.");
    this.exitEditing();
    this.flush();
    const guided = isGuidedEvent(this.pages);
    const selected = this.pages[this.active];
    if (guided && (pages.length !== 1 || !pages[0].id?.startsWith("edu-") || stageForEducation(pages[0].id.slice(4) as EducationCategory) !== selected.flowRole)) {
      throw new Error("لطفاً قالب متناسب با مرحلهٔ فعلی انتخاب کنید.");
    }
    const replace = guided || selected.objects.length === 0;
    const existing = guided ? fieldsAfterRemovingPages(this.posterFields, [selected], this.pages.filter((_, i) => i !== this.active)) : this.posterFields;
    const bound = bindTemplateFields(pages, fields, existing);
    const to = { width: this.width, height: this.height };
    const incoming: PageData[] = bound.pages.map((p) => ({
      id: guided ? selected.id : newPageId(),
      ...(guided ? { name: selected.name, flowRole: selected.flowRole, transitionFrom: selected.transitionFrom } : {}),
      background: p.background,
      objects: scaleObjects(structuredClone(p.objects), size, to).map((o) => ({ ...o, id: uid() })),
    }));
    const at = replace ? this.active : this.active + 1;
    this.posterFields = [...existing, ...bound.fields];
    this.pages = [...this.pages.slice(0, at), ...incoming, ...this.pages.slice(replace ? at + 1 : at)];
    this.active = at;
    await this.loadPage(at);
    this.commit();
  }

  /** Changes the canvas size, scaling and re-centering all content to fit. */
  async resize(width: number, height: number): Promise<void> {
    this.exitEditing();
    this.flush();
    const from = { width: this.width, height: this.height };
    this.pages = this.pages.map((p) => ({ ...p, objects: scaleObjects(p.objects, from, { width, height }) }));
    this.width = width;
    this.height = height;
    this.applyZoom();
    await this.loadPage(this.active);
    this.commit();
  }

  // ---------------------------------------------------------------- zoom

  setZoom(zoom: number): void {
    this.zoom = Math.min(8, Math.max(0.05, zoom));
    this.applyZoom();
    this.emit();
  }

  getZoom(): number {
    return this.zoom;
  }

  private applyZoom(): void {
    this.canvas.setRenderDimensions(Math.max(1, Math.round(this.width * this.zoom)), Math.max(1, Math.round(this.height * this.zoom)));
    this.canvas.setZoom(this.zoom);
    this.canvas.requestRenderAll();
  }

  fitZoom(containerWidth: number, containerHeight: number, padding = 64, mode: "fit" | "fill" = "fit"): number {
    const horizontal = (containerWidth - padding * 2) / this.width;
    const vertical = (containerHeight - padding * 2) / this.height;
    const zoom = mode === "fill" ? Math.max(horizontal, vertical) : Math.min(horizontal, vertical);
    return Math.max(0.05, Math.min(zoom, 4));
  }

  // ---------------------------------------------------------------- adding content

  private center(): Point {
    return new Point(this.width / 2, this.height / 2);
  }

  async addSerialized(objects: SerializedObject[], at?: { x: number; y: number }): Promise<void> {
    if (this.canvas.getObjects().length + objects.length > MAX_OBJECTS_PER_PAGE) throw new Error(`A page supports up to ${MAX_OBJECTS_PER_PAGE} layers`);
    this.exitEditing();
    const enlivened = await enlivenSafe(objects.map((o) => ({ ...o, id: uid() })));
    if (!enlivened.length) return;
    await loadFonts(collectFonts(objects));
    for (const o of enlivened) {
      this.prepare(o);
      if (at) {
        o.set({ left: at.x, top: at.y });
      }
      o.setCoords();
    }
    this.canvas.add(...enlivened);
    this.select(enlivened);
    this.commit();
  }

  async addImage(url: string, name = "تصویر", at?: { x: number; y: number }): Promise<void> {
    const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    const maxW = this.width * 0.6;
    const maxH = this.height * 0.6;
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const c = at ?? this.center();
    img.set({ left: c.x, top: c.y, scaleX: scale, scaleY: scale, name, id: uid() });
    this.prepare(img);
    this.canvas.add(img);
    this.select([img]);
    this.commit();
  }

  private removePageBackgroundImage(): void {
    const images = this.canvas.getObjects().filter((object) => object.pageBackgroundImage === true);
    if (images.length) this.canvas.remove(...images);
  }

  async setBackgroundImage(url: string): Promise<void> {
    const request = ++this.backgroundRequest;
    const pageLoad = this.loadToken;
    const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    if (this.disposed || this.loading || request !== this.backgroundRequest || pageLoad !== this.loadToken) {
      img.dispose();
      return;
    }
    const scale = Math.max(this.width / img.width, this.height / img.height);
    img.set({ left: this.width / 2, top: this.height / 2, scaleX: scale, scaleY: scale, name: "تصویر پس‌زمینه", id: uid(), locked: true, pageBackgroundImage: true });
    this.prepare(img);
    this.removePageBackgroundImage();
    this.canvas.insertAt(0, img);
    this.canvas.requestRenderAll();
    this.commit();
  }

  selectedImageUploadId(): string | null {
    const image = this.canvas.getActiveObject();
    if (!(image instanceof FabricImage) || image.locked) return null;
    const src = image.getSrc().replace(/^https?:\/\/[^/]+/, "");
    return /^\/api\/uploads\/([A-Za-z0-9_-]{8,64})$/.exec(src)?.[1] ?? null;
  }

  applyImageFilter(preset: "none" | "grayscale" | "sepia" | "vivid"): void {
    const image = this.canvas.getActiveObject();
    if (!(image instanceof FabricImage) || image.locked) return;
    image.filters = preset === "grayscale" ? [new filters.Grayscale()]
      : preset === "sepia" ? [new filters.Sepia()]
        : preset === "vivid" ? [new filters.Contrast({ contrast: 0.2 }), new filters.Saturation({ saturation: 0.3 })] : [];
    image.applyFilters();
    this.canvas.requestRenderAll();
    this.commit();
  }

  cropImage(inset: number): void {
    const image = this.canvas.getActiveObject();
    if (!(image instanceof FabricImage) || image.locked || inset < 0 || inset >= 0.45) return;
    const element = image.getElement();
    const width = element.width;
    const height = element.height;
    const nextWidth = width * (1 - inset * 2);
    const nextHeight = height * (1 - inset * 2);
    const center = image.getCenterPoint();
    image.set({ cropX: width * inset, cropY: height * inset, width: nextWidth, height: nextHeight });
    image.setPositionByOrigin(center, "center", "center");
    image.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
  }

  async replaceSelectedImage(url: string): Promise<void> {
    const old = this.canvas.getActiveObject();
    if (!(old instanceof FabricImage) || old.locked) return;
    const replacement = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    const center = old.getCenterPoint();
    replacement.set({
      angle: old.angle, opacity: old.opacity,
      scaleX: old.getScaledWidth() / replacement.width, scaleY: old.getScaledHeight() / replacement.height,
      name: old.name, id: old.id,
    });
    replacement.setPositionByOrigin(center, "center", "center");
    const index = this.canvas.getObjects().indexOf(old);
    this.canvas.remove(old);
    this.prepare(replacement);
    this.canvas.insertAt(index, replacement);
    this.select([replacement]);
    this.commit();
  }

  // ---------------------------------------------------------------- selection

  private select(objects: FabricObject[]): void {
    const c = this.canvas;
    c.discardActiveObject();
    if (objects.length === 1) c.setActiveObject(objects[0]);
    else if (objects.length > 1) c.setActiveObject(new ActiveSelection(objects, { canvas: c }));
    c.requestRenderAll();
  }

  selectAll(): void {
    this.select(this.canvas.getObjects().filter((o) => o.visible !== false && !o.locked));
    this.emit();
  }

  deselect(): void {
    this.exitEditing();
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.emit();
  }

  isEditingText(): boolean {
    const a = this.canvas.getActiveObject();
    return a instanceof IText && a.isEditing;
  }

  finishTextEditing(): boolean {
    if(!this.isEditingText())return false;
    this.exitEditing();
    this.canvas.requestRenderAll();
    this.emit();
    return true;
  }

  private exitEditing(): void {
    const a = this.canvas.getActiveObject();
    if (a instanceof IText && a.isEditing) a.exitEditing();
  }

  /** Runs fn with the selected objects in canvas coordinates, then reselects them. */
  private withDetached<T>(fn: (objects: FabricObject[]) => T): T {
    const objects = this.canvas.getActiveObjects();
    this.canvas.discardActiveObject();
    const result = fn(objects);
    for (const o of objects) o.setCoords();
    this.select(objects.filter((o) => this.canvas.getObjects().includes(o)));
    return result;
  }

  private findById(id: string): FabricObject | undefined {
    return this.canvas.getObjects().find((o) => o.id === id);
  }

  // ---------------------------------------------------------------- editing

  deleteSelection(): void {
    const objects = this.canvas.getActiveObjects().filter((o) => !o.locked);
    if (!objects.length) return;
    this.canvas.discardActiveObject();
    this.canvas.remove(...objects);
    this.canvas.requestRenderAll();
    this.commit();
  }

  copy(): boolean {
    if (!this.canvas.getActiveObject()) return false;
    this.clipboard = this.withDetached((objects) => objects.map(serialize));
    return true;
  }

  cut(): void {
    if (this.copy()) this.deleteSelection();
  }

  async paste(): Promise<void> {
    if (!this.clipboard.length) return;
    this.clipboard = this.clipboard.map((o) => ({
      ...o,
      left: (Number(o.left) || 0) + PASTE_OFFSET,
      top: (Number(o.top) || 0) + PASTE_OFFSET,
    }));
    await this.addSerialized(this.clipboard.map((o) => ({ ...o, locked: false })));
  }

  hasClipboard(): boolean {
    return this.clipboard.length > 0;
  }

  async duplicate(): Promise<void> {
    if (!this.canvas.getActiveObject()) return;
    const data = this.withDetached((objects) => objects.map(serialize));
    await this.addSerialized(
      data.map((o) => ({ ...o, locked: false, left: (Number(o.left) || 0) + PASTE_OFFSET, top: (Number(o.top) || 0) + PASTE_OFFSET })),
    );
  }

  group(): void {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof ActiveSelection)) return;
    if(this.focusedLayout&&!this.selectionInfo()?.canGroup)return;
    const c = this.canvas;
    const all = c.getObjects();
    const objects = [...c.getActiveObjects()].sort((a, b) => all.indexOf(a) - all.indexOf(b));
    const index = all.indexOf(objects[0]);
    c.discardActiveObject();
    c.remove(...objects);
    const group = new Group(objects, { id: uid(), name: "گروه" } as Partial<Group>);
    this.prepare(group);
    c.insertAt(Math.max(0, index), group);
    c.setActiveObject(group);
    c.requestRenderAll();
    this.commit();
  }

  ungroup(): void {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof Group) || active instanceof ActiveSelection || active.locked) return;
    if(this.focusedLayout&&(active.posterFieldId||active.elementKind))return;
    const c = this.canvas;
    const index = c.getObjects().indexOf(active);
    c.discardActiveObject();
    const items = active.removeAll();
    c.remove(active);
    for (const o of items) this.prepare(o);
    c.insertAt(index, ...items);
    this.select(items);
    this.commit();
  }

  toggleLock(): void {
    const objects = this.canvas.getActiveObjects();
    if (!objects.length) return;
    const lock = !objects.every((o) => o.locked);
    for (const o of objects) {
      o.locked = lock;
      applyLockState(o);
      this.applyFocusedLayout(o);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  private rememberFocusedTextOrder():void {
    const page=this.pages[this.active];
    if(!this.focusedLayout||!page||page.focusedTextOrder)return;
    this.pages=this.pages.map((p,i)=>i===this.active?{...p,focusedTextOrder:this.canvas.getObjects().filter(o=>o instanceof IText&&o.id).map(o=>o.id!)}:p);
  }

  reorder(direction: LayerOrderDirection): boolean {
    const c=this.canvas;
    const all=c.getObjects();
    const selected=c.getActiveObjects();
    if(!selected.length||selected.some(o=>o.locked)||this.loading)return false;
    const order=planLayerOrder(all,selected,direction,o=>o.pageBackgroundImage===true,
      this.focusedLayout?(a,b)=>a.visible!==false&&b.visible!==false&&a.isOverlapping(b):undefined);
    if(order.every((object,index)=>object===all[index]))return false;
    this.rememberFocusedTextOrder();
    // Explicit stack indices keep drawing, serialization and the layer list in sync.
    order.forEach((object,index)=>{if(c.getObjects()[index]!==object)c.moveObjectTo(object,index)});
    c.requestRenderAll();
    this.commit();
    return true;
  }

  align(mode: AlignMode): void {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    const multi = active instanceof ActiveSelection;
    const frame = multi ? active.getBoundingRect() : { left: 0, top: 0, width: this.width, height: this.height };
    this.withDetached((objects) => {
      for (const o of objects) {
        if (o.locked) continue;
        const b = o.getBoundingRect();
        let dx = 0;
        let dy = 0;
        if (mode === "left") dx = frame.left - b.left;
        if (mode === "center") dx = frame.left + frame.width / 2 - (b.left + b.width / 2);
        if (mode === "right") dx = frame.left + frame.width - (b.left + b.width);
        if (mode === "top") dy = frame.top - b.top;
        if (mode === "middle") dy = frame.top + frame.height / 2 - (b.top + b.height / 2);
        if (mode === "bottom") dy = frame.top + frame.height - (b.top + b.height);
        o.set({ left: o.left + dx, top: o.top + dy });
      }
    });
    this.commit();
  }

  /** Spreads 3+ selected objects evenly along an axis. */
  distribute(axis: "x" | "y"): void {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof ActiveSelection) || active.size() < 3) return;
    this.withDetached((objects) => {
      const items = objects.map((o) => ({ o, b: o.getBoundingRect() }));
      const start = (b: { left: number; top: number }) => (axis === "x" ? b.left : b.top);
      const size = (b: { width: number; height: number }) => (axis === "x" ? b.width : b.height);
      items.sort((a, b) => start(a.b) - start(b.b));
      const first = items[0].b;
      const last = items[items.length - 1].b;
      const total = start(last) + size(last) - start(first);
      const gap = (total - items.reduce((s, i) => s + size(i.b), 0)) / (items.length - 1);
      let cursor = start(first);
      for (const { o, b } of items) {
        const delta = cursor - start(b);
        if (axis === "x") o.set("left", o.left + delta);
        else o.set("top", o.top + delta);
        cursor += size(b) + gap;
      }
    });
    this.commit();
  }

  flip(axis: "x" | "y"): void {
    for (const o of this.canvas.getActiveObjects()) {
      if (o.locked) continue;
      if (axis === "x") o.set("flipX", !o.flipX);
      else o.set("flipY", !o.flipY);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  nudge(dx: number, dy: number): void {
    const active = this.canvas.getActiveObject();
    if (!active || this.canvas.getActiveObjects().some((o) => o.locked)) return;
    active.set({ left: active.left + dx, top: active.top + dy });
    active.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
  }

  setSelectionGeometry(layerId: string, key: SelectionGeometryKey, value: number, lockRatio: boolean): boolean {
    const object = this.canvas.getActiveObject();
    if (!object || object.id !== layerId || object.locked || object instanceof ActiveSelection ||
        !Number.isFinite(value) || Math.abs(value) > 100_000) return false;
    if (key === "x" || key === "y") {
      const box = object.getBoundingRect();
      if (key === "x") object.set("left", object.left + value - box.left);
      else object.set("top", object.top + value - box.top);
    } else if (key === "angle") {
      const center = object.getRelativeCenterPoint();
      object.rotate(((value % 360) + 360) % 360);
      object.setPositionByOrigin(center, "center", "center");
    } else {
      const size = key === "width" ? Math.abs(object.width * object.scaleX) : Math.abs(object.height * object.scaleY);
      if (value < 1 || size <= 0) return false;
      const factor = value / size;
      const sx = object.scaleX * (key === "width" || lockRatio ? factor : 1);
      const sy = object.scaleY * (key === "height" || lockRatio ? factor : 1);
      if (Math.abs(object.width * sx) > 100_000 || Math.abs(object.height * sy) > 100_000) return false;
      const box = object.getBoundingRect();
      object.set({ scaleX: sx, scaleY: sy });
      object.setCoords();
      const resized = object.getBoundingRect();
      object.set({ left: object.left + box.left - resized.left, top: object.top + box.top - resized.top });
    }
    object.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  /** Applies visual properties to every selected object (recursing into groups for colors). */
  updateSelection(props: Partial<{ fill: string; stroke: string; strokeWidth: number; opacity: number; radius: number; shadow: boolean }>): void {
    const targets = this.canvas.getActiveObjects();
    const buttonColors = new Map<string, PosterField>();
    const apply = (o: FabricObject, fill: string | undefined) => {
      if(o.name===ELEMENT_LABEL_NAME)return;
      const field = fill !== undefined && this.posterFields.find((item) => item.id === o.posterFieldId && item.kind === "button");
      if (field && field.button && fill !== undefined) {
        const color = /^#[0-9a-f]{3}$/i.test(fill) ? "#" + [...fill.slice(1)].map((digit) => digit + digit).join("") : fill;
        if (/^#[0-9a-f]{6}$/i.test(color)) buttonColors.set(field.id, { ...field, button: { ...field.button, color } });
        // Do not recolor the button caption or leave an unpublished canvas-only fill.
        fill = undefined;
      }
      if (o instanceof Group) {
        for (const child of o.getObjects()) apply(child, fill);
        o.set("dirty", true);
        return;
      }
      if (fill !== undefined) {
        if (o instanceof IText && o.isEditing && o.selectionStart !== o.selectionEnd) o.setSelectionStyles({ fill });
        else o.set("fill", fill);
      }
      if (props.stroke !== undefined) o.set({ stroke: props.stroke, strokeWidth: o.strokeWidth || 2 });
      if (props.strokeWidth !== undefined) o.set({ strokeWidth: props.strokeWidth, stroke: o.stroke ?? "#111111" });
      if (props.radius !== undefined && typeOf(o) === "rect") o.set({ rx: props.radius, ry: props.radius } as Partial<FabricObject>);
    };
    for (const o of targets) {
      if (o.locked) continue;
      if (props.opacity !== undefined) o.set("opacity", props.opacity);
      if (props.shadow !== undefined) {
        o.set("shadow", props.shadow ? { color: "rgba(0,0,0,0.25)", blur: 24, offsetX: 0, offsetY: 8 } : null);
      }
      apply(o, props.fill);
      o.setCoords();
    }
    if (buttonColors.size) {
      this.posterFields = this.posterFields.map((field) => buttonColors.get(field.id) ?? field);
      for (const field of buttonColors.values()) this.syncButtonFrames(field);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  /** Recolor an icon without converting its stroked outlines into filled silhouettes. */
  setSelectedIconColor(color:string):boolean {
    const object=this.canvas.getActiveObject();
    if(!object||object.locked||elementKindOf(object)!=="icon"||!/^#[0-9a-f]{6}$/i.test(color))return false;
    const painted=(v:unknown)=>typeof v==="string" && v!=="none" && v!=="transparent" && v!=="";
    const recolor=(o:FabricObject)=>{
      if(o.name===ELEMENT_LABEL_NAME)return;
      if(o instanceof Group){for(const child of o.getObjects())recolor(child);o.set("dirty",true);return;}
      if(painted(o.stroke)&&o.strokeWidth>0)o.set("stroke",color);
      if(painted(o.fill))o.set("fill",color);
      o.set("dirty",true);
    };
    recolor(object);this.canvas.requestRenderAll();this.commit();return true;
  }

  /** Add a real, editable centered text layer; group it with the original artwork. */
  setSelectedElementLabel(layerId:string,patch:{text?:string;color?:string;fontSize?:number}):boolean {
    const object=this.canvas.getActiveObject();
    if(this.loading||this.disposed||!object||object.id!==layerId||!canLabelElement(object))return false;
    const existing=labelOf(object), value=(patch.text??existing?.text??"").slice(0,100);
    if(!existing&&!value.trim())return true;
    const c=this.canvas;
    const box=object.getBoundingRect(), center=object.getCenterPoint();
    const artwork=existing&&object instanceof Group?object.getObjects()[0]:object;
    const maxW=Math.max(16,existing?existing.width:box.width*.8);
    const maxH=Math.max(16,existing?artwork.getScaledHeight()*.72:box.height*.72);
    const maxSize=Math.max(8,Math.min(maxW,maxH)*.45);
    const requested=patch.fontSize!==undefined&&Number.isFinite(patch.fontSize)?patch.fontSize:existing?.fontSize??Math.min(maxW,maxH)*.33;
    const fontSize=Math.max(8,Math.min(maxSize,requested));
    const ink=patch.color&&/^#[0-9a-f]{6}$/i.test(patch.color)?patch.color:existing?.fill??labelDefaultColor(object);
    const label=existing??new Textbox(value,{left:center.x,top:center.y,originX:"center",originY:"center",width:maxW,fontFamily:PERSIAN_FONT,fontWeight:"bold",fontSize,fill:ink,textAlign:"center",splitByGrapheme:true});
    label.set({text:value,fill:ink,fontSize,direction:/[\u0600-\u06ff]/u.test(value)?"rtl":"ltr",width:maxW,originX:"center",originY:"center"});
    label.initDimensions();
    while(label.height>maxH&&label.fontSize>8){label.set("fontSize",Math.max(8,label.fontSize-1));label.initDimensions();}
    label.name=ELEMENT_LABEL_NAME;
    label.id??=uid();
    if(existing&&object instanceof Group){
      label.set({left:0,top:0});label.setCoords();object.set("dirty",true);object.setCoords();
    }else{
      const index=c.getObjects().indexOf(object),kind=elementKindOf(object),name=object.name;
      c.discardActiveObject();c.remove(object);
      const clickTarget=object.clickTarget,checkInputs=object.checkInputs;
      object.clickTarget=undefined;object.checkInputs=undefined;object.id=uid();
      const group=new Group([object,label],{originX:"center",originY:"center"});
      group.id=layerId;group.name=name;group.elementKind=kind;group.clickTarget=clickTarget;group.checkInputs=checkInputs;
      this.prepare(group);c.insertAt(index,group);c.setActiveObject(group);group.setCoords();
    }
    c.requestRenderAll();this.commit();return true;
  }

  /** Make selected artwork an interaction without replacing the artwork. */
  setFocusedInteraction(target:string,validate:boolean):boolean{
    if(this.loading||this.disposed)return false;
    let active=this.canvas.getActiveObject();
    if(active instanceof ActiveSelection){
      if(!target||!this.selectionInfo()?.canGroup)return false;
      this.group();active=this.canvas.getActiveObject();
    }
    if(!active||active.locked||active.posterFieldId||active.posterTextInput||active.posterTextBindings?.length||active.posterParticipantCounter||active.posterComputed)return false;
    this.exitEditing();
    this.setInteraction(target,validate);
    this.applyFocusedLayout(active);this.canvas.requestRenderAll();this.emit();return true;
  }
  setSelectedObjectBackground(color:string):boolean{
    const active=this.canvas.getActiveObject();
    if(!active||active.locked||active instanceof ActiveSelection)return false;
    active.set("backgroundColor",color==="transparent"||color==="none"?"":color);
    this.canvas.requestRenderAll();this.commit();return true;
  }
  /** Button appearance belongs to this layer; copy an existing shared variable before editing it. */
  updateSelectedButtonField(layerId:string,patch:Partial<NonNullable<PosterField["button"]>>):boolean{
    const active=this.canvas.getActiveObject();
    if(!active||active.id!==layerId||active.locked||active instanceof ActiveSelection)return false;
    const field=this.posterFields.find(f=>f.id===active.posterFieldId&&f.kind==="button");
    if(!field?.button)return false;
    const result=posterFieldSchema.safeParse({...field,button:{...field.button,...patch}});
    if(!result.success)return false;
    let references=0;
    function visit(objects:SerializedObject[]){for(const o of objects){if(o.posterFieldId===field!.id)references++;if(Array.isArray(o.objects))visit(o.objects as SerializedObject[])}}
    for(const page of this.toDoc().pages)visit(page.objects);
    let next=result.data;
    if(references>1){
      if(this.posterFields.length>=MAX_POSTER_FIELDS)return false;
      next={...next,id:crypto.randomUUID()};
      this.posterFields=[...this.posterFields,next];active.posterFieldId=next.id;
    }else this.posterFields=this.posterFields.map(f=>f.id===field.id?next:f);
    this.paintButtonFrame(active,next,true);
    this.canvas.requestRenderAll();this.commit();return true;
  }

  setInteraction(target: string, checkInputs: boolean, showValue = false): void {
    const layer = this.canvas.getActiveObject();
    if (!layer || layer.locked || layer instanceof ActiveSelection || this.loading || this.disposed) return;
    layer.clickTarget = target || undefined;
    layer.checkInputs = target ? checkInputs : undefined;
    layer.showValue = showValue || undefined;
    if (target) { layer.posterFieldId = undefined; layer.posterTextBindings = undefined; layer.posterTextInput = undefined; }
    this.commit();
  }

  addPosterPreset(target: PosterButtonAction): boolean {
    if (this.loading || this.disposed || this.canvas.getObjects().length >= MAX_OBJECTS_PER_PAGE) return false;
    const caption = { next: "بعدی", previous: "قبلی", download: "دانلود پوستر", share: "اشتراک‌گذاری", invite: "دعوت" }[target];
    const existing = this.posterFields.find((entry) => entry.kind === "button" &&
      entry.button?.target === target && entry.button.caption === caption && entry.label === caption);
    if (!existing && this.posterFields.length >= MAX_POSTER_FIELDS) return false;
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) this.posterFields = [...this.posterFields, { id, label: caption, kind: "button", options: [],
      required: false, showOnPoster: true, button: { caption, target, validate: target !== "previous" && target !== "invite",
        color: "#FFDC76", ink: "#25123A" } }];
    return this.addPosterButton(id, target === "next" || target === "share" ? "left" : target === "previous" || target === "invite" ? "right" : "center",
      target === "share" || target === "invite" ? 0.69 : 0.84);
  }

  addPosterPhotoFrame(): boolean {
    if (this.loading || this.disposed || this.canvas.getObjects().length >= MAX_OBJECTS_PER_PAGE) return false;
    const label = "عکس مخاطب";
    const existing = this.posterFields.find((entry) => entry.kind === "photo" && entry.showOnPoster && entry.label === label);
    if (!existing && this.posterFields.length >= MAX_POSTER_FIELDS) return false;
    this.exitEditing();
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) this.posterFields = [...this.posterFields, { id, label, kind: "photo", options: [], required: false, showOnPoster: true }];
    const size = Math.min(this.width * 0.62, this.height * 0.35);
    const frame = new Rect({ width: size, height: size, left: this.width / 2, top: this.height * 0.48,
      originX: "center", originY: "center", rx: size * 0.08, ry: size * 0.08,
      fill: "#f2eefb", stroke: "#7c3aed", strokeWidth: 2, strokeDashArray: [6, 4] });
    frame.name = label;
    frame.posterFieldId = id;
    frame.id = uid();
    this.prepare(frame);
    this.canvas.add(frame);
    this.select([frame]);
    this.commit();
    return true;
  }

  addPosterButton(fieldId: string, placement: "center" | "left" | "right" = "center", positionY = 0.84): boolean {
    const field = this.posterFields.find((entry) => entry.id === fieldId);
    if (this.loading || this.disposed || field?.kind !== "button" || !field.button ||
        this.canvas.getObjects().length >= MAX_OBJECTS_PER_PAGE) return false;
    this.exitEditing();
    const { caption, color, ink } = field.button;
    const width = this.width * (placement === "center" ? 0.62 : 0.4);
    const height = Math.min(this.height * 0.12, width * 0.36);
    const background = new Rect({ width, height, rx: height * 0.25, ry: height * 0.25,
      fill: color, strokeWidth: 0, originX: "center", originY: "center" });
    background.name = "__posterButtonBackground";
    const text = new Textbox(caption, { width: width * 0.9, fontSize: Math.min(height * 0.36, width * 0.08),
      fontFamily: "Tahoma", fontWeight: 700, textAlign: "center", direction: "rtl",
      fill: ink, strokeWidth: 0, originX: "center", originY: "center" });
    text.name = "__posterButtonCaption";
    const group = new Group([background, text], { left: this.width * (placement === "left" ? 0.25 : placement === "right" ? 0.75 : 0.5),
      top: this.height * positionY,
      originX: "center", originY: "center" });
    group.name = field.label;
    group.posterFieldId = field.id;
    group.id = uid();
    this.prepare(group);
    this.canvas.add(group);
    this.select([group]);
    this.commit();
    return true;
  }

  setResponsivePoster(enabled: boolean): void {
    if (this.loading || this.disposed) return;
    const mode = enabled ? "responsive" : undefined;
    if (this.posterLayout === mode) return;
    this.posterLayout = mode;
    this.commit();
  }

  private paintButtonFrame(layer: FabricObject, field: PosterField, updateCaption = false): void {
    if (layer.posterFieldId === field.id && field.button) {
      if (layer instanceof Rect) layer.set("fill", field.button.color);
      if (layer instanceof Group) {
        for (const child of layer.getObjects()) {
          if (child.name === "__posterButtonBackground") child.set("fill", field.button.color);
          if (child.name === "__posterButtonCaption") {
            child.set("fill", field.button.ink);
            if (updateCaption && child instanceof IText && child.text !== field.button.caption) {
              child.set({ text: field.button.caption, styles: {} });
              child.initDimensions();
              child.setCoords();
            }
          }
        }
        layer.set("dirty", true);
      }
    }
    if (layer instanceof Group) for (const child of layer.getObjects()) this.paintButtonFrame(child, field, updateCaption);
  }

  private syncButtonFrames(field: PosterField, updateCaption = false): void {
    this.pages = this.pages.map((page, index) => index === this.active ? page : {
      ...page, objects: page.objects.map((layer) => buttonFrameWithColors(layer, field, updateCaption)),
    });
    for (const layer of this.canvas.getObjects()) this.paintButtonFrame(layer, field, updateCaption);
  }

  savePosterField(field: PosterField): void {
    if (this.loading || this.disposed) return;
    const existing = this.posterFields.find((item) => item.id === field.id);
    if (!existing && this.posterFields.length >= MAX_POSTER_FIELDS) return;
    this.posterFields = existing
      ? this.posterFields.map((item) => item.id === field.id ? { ...field, kind: item.kind } : item)
      : [...this.posterFields, field];
    if (field.kind === "button" && field.button) {
      this.syncButtonFrames(field, existing?.button?.caption !== field.button.caption);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  removePosterField(fieldId: string): void {
    if (this.loading || this.disposed) return;
    this.posterFields = this.posterFields.filter((field) => field.id !== fieldId);
    // IDs are never reused; removing the definition also detaches copies on every page.
    this.canvas.requestRenderAll();
    this.commit();
  }

  bindPosterField(layerId: string, fieldId: string | PosterField | null, showValue = false, pageId?: string): string | undefined {
    if (this.loading || this.disposed) return "صفحه هنوز آماده نیست. پس از بارگذاری دوباره امتحان کن.";
    if (pageId !== undefined && this.pages[this.active]?.id !== pageId) return "صفحه عوض شده است. عنصر را در صفحهٔ فعلی انتخاب کن.";
    const selection = this.canvas.getActiveObject();
    if (selection instanceof ActiveSelection) return "برای اتصال متغیر فقط یک عنصر انتخاب کن.";
    if (selection && selection.id !== layerId) return "عنصر انتخاب‌شده عوض شده است. اتصال را دوباره از همان عنصر باز کن.";
    // The form targets the layer it was opened for, even if its native
    // controls temporarily take focus away from the canvas.
    const layer = selection ?? this.findById(layerId);
    if (!layer) return "عنصر دیگر در این صفحه نیست. دوباره یک عنصر انتخاب کن.";
    if (layer.locked) return "این عنصر قفل است. قفل آن را در بخش «لایه‌ها» باز کن.";
    const creating = fieldId !== null && typeof fieldId !== "string";
    const field = creating ? fieldId : this.posterFields.find((item) => item.id === fieldId);
    if (fieldId !== null) {
      if (!field) return "این متغیر دیگر در قالب وجود ندارد. یک متغیر دیگر انتخاب کن.";
      if (!field.showOnPoster) return "برای این متغیر، «نمایش روی پوستر» را روشن کن.";
      if (!canBindPosterField(field.kind, typeOf(layer))) return "این نوع عنصر از اتصال متغیر پشتیبانی نمی‌کند.";
    }
    if (creating) {
      if (this.posterFields.length >= MAX_POSTER_FIELDS) return "تعداد متغیرهای این قالب به سقف مجاز رسیده است.";
      if (this.posterFields.some((item) => item.id === fieldId.id)) return "این متغیر از قبل در قالب وجود دارد.";
      this.posterFields = [...this.posterFields, fieldId];
    }
    this.exitEditing();
    layer.clickTarget = undefined;
    layer.checkInputs = undefined;
    layer.showValue = showValue && field && field.kind !== "button" ? true : undefined;
    layer.posterFieldId = field?.id;
    if (field) { layer.posterTextBindings = undefined; layer.posterTextInput = undefined; }
    if (field?.kind === "button") {
      this.paintButtonFrame(layer, field);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  setSelectedButtonAppearance(layerId: string, patch: { caption?: string; color?: string; ink?: string }): boolean {
    const group = this.canvas.getActiveObject();
    if (this.loading || this.disposed || !(group instanceof Group) || group instanceof ActiveSelection ||
        group.locked || group.id !== layerId || this.posterFields.some((field) => field.id === group.posterFieldId && field.kind === "button")) return false;
    const background = group.getObjects().find((child) => child instanceof Rect && child.name === "__posterButtonBackground");
    const caption = group.getObjects().find((child) => child instanceof IText && child.name === "__posterButtonCaption");
    if (!background || !(caption instanceof IText)) return false;
    if (patch.color !== undefined) background.set("fill", patch.color);
    if (patch.ink !== undefined) caption.set("fill", patch.ink);
    if (patch.caption !== undefined && caption.text !== patch.caption) {
      caption.set({ text: patch.caption, styles: {} });
      caption.initDimensions();
      caption.setCoords();
    }
    group.set("dirty", true);
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  setSelectedPosterText(layerId: string, text: string, bindings: PosterTextBinding[], input = false): boolean {
    const active = this.canvas.getActiveObject();
    if (this.loading || this.disposed || !(active instanceof IText) || active.locked || active.id !== layerId ||
        active.posterFieldId || active.clickTarget) return false;
    const used = bindings.filter(binding => text.includes(binding.token));
    if (used.some(binding => !this.posterFields.some(field => field.id === binding.fieldId && canInsertPosterText(field)) &&
        !active.posterTextBindings?.some(prior => prior.token === binding.token && prior.fieldId === binding.fieldId))) return false;
    if (input && used.some(binding => !this.posterFields.some(field => field.id === binding.fieldId && canTypePosterText(field)))) return false;
    this.exitEditing();
    active.posterTextBindings = used.length ? used : undefined;
    active.posterTextInput = input && used.length ? true : undefined;
    if (active.text !== text) active.set({ styles: {}, text });
    active.initDimensions();
    active.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  convertInlineChoiceToTyping(layerId: string, fieldId: string): boolean {
    if(this.loading||this.disposed)return false;
    const next=inlineChoiceAsText(this.toDoc(),this.active,layerId,fieldId);
    if(!next)return false;
    this.posterFields=this.posterFields.map(field=>field.id===next.id?next:field);
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  updateFocusedText(layerId: string, text: string): boolean {
    const layer = this.canvas.getObjects().find(obj => obj.id === layerId);
    if (this.loading || this.disposed || !(layer instanceof IText) || layer.locked || layer.visible === false || layer.posterFieldId || layer.clickTarget) return false;
    if (layer.posterTextInput && layer.posterTextBindings?.some(binding=>binding.token==="…") && !text.includes("…")) text=text.replace(/\.{3}/,"…");
    if (layer.posterTextBindings?.length && (!layer.posterTextInput || layer.posterTextBindings.some(binding=>!text.includes(binding.token)))) return false;
    if (layer.text === text) return true;
    layer.set({ styles: {}, text });
    layer.initDimensions();
    layer.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  setSelectedTextContent(layerId: string, text: string): boolean {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof IText) || active.locked || active.isEditing || active.id !== layerId) return false;
    if (active.text === text) return true;
    active.set({ styles: {}, text });
    active.initDimensions();
    active.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
    return true;
  }

  async updateText(props: Partial<TextProps>): Promise<void> {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof IText) || active.locked) return;
    if (props.fontFamily) await loadFonts([props.fontFamily]);
    const styleKeys = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "underline", "linethrough"] as const;
    const hasRange = active.isEditing && active.selectionStart !== active.selectionEnd;
    if (hasRange && Object.keys(props).every((k) => (styleKeys as readonly string[]).includes(k))) {
      active.setSelectionStyles(props);
    } else {
      active.set(props);
      // Whole-object changes override per-character styles of the same keys.
      if (active.styles && Object.keys(active.styles).length) {
        const keys = Object.keys(props).filter((k) => (styleKeys as readonly string[]).includes(k));
        for (const k of keys) active.cleanStyle(k as (typeof styleKeys)[number]);
      }
    }
    active.initDimensions();
    active.setCoords();
    this.canvas.requestRenderAll();
    this.commit();
  }

  // ---------------------------------------------------------------- layers

  selectLayer(id: string, additive: boolean): void {
    const obj = this.findById(id);
    if (!obj) return;
    this.exitEditing();
    if (additive) {
      const current = this.canvas.getActiveObjects();
      const next = current.includes(obj) ? current.filter((o) => o !== obj) : [...current, obj];
      this.select(next);
    } else {
      this.select([obj]);
    }
    this.emit();
  }

  toggleLayerVisibility(id: string): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.visible = obj.visible === false;
    if (!obj.visible && this.canvas.getActiveObjects().includes(obj)) this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.commit();
  }

  toggleLayerLock(id: string): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.locked = !obj.locked;
    applyLockState(obj);
    this.applyFocusedLayout(obj);
    this.canvas.requestRenderAll();
    this.commit();
  }

  renameLayer(id: string, name: string): void {
    const obj = this.findById(id);
    if (!obj) return;
    obj.name = name.trim().slice(0, 80) || undefined;
    this.commit();
  }

  /** Moves a layer to a position in the top-first layer list. */
  moveLayer(id: string, toListIndex: number): void {
    const obj = this.findById(id);
    if (!obj || obj.locked || obj.pageBackgroundImage) return;
    const all = this.canvas.getObjects();
    const count = all.length;
    const floor=all.filter(object=>object.pageBackgroundImage===true).length;
    const index = Math.max(floor, Math.min(count - 1, count - 1 - toListIndex));
    if(all.indexOf(obj)===index)return;
    this.rememberFocusedTextOrder();
    this.canvas.moveObjectTo(obj, index);
    this.canvas.requestRenderAll();
    this.commit();
  }

  /** Scene coordinates for a client (viewport) point, used for drag-and-drop. */
  clientToScene(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.upperCanvasEl.getBoundingClientRect();
    return { x: (clientX - rect.left) / this.zoom, y: (clientY - rect.top) / this.zoom };
  }

  onDoubleClick(handler: (e: TPointerEventInfo) => void): void {
    this.canvas.on("mouse:dblclick", handler);
  }
}
