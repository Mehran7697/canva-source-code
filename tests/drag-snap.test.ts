import { Rect } from "fabric";
import { describe, expect, it } from "vitest";
import { freshDragBounds, snapAxis, type SnapAnchor } from "@/lib/design/drag-snap";
describe("drag alignment", () => {
  it("uses the current pointer position before Fabric updates its cached geometry", () => {
    const rect=new Rect({left:90,top:50,width:20,height:20,strokeWidth:0,originX:"left",originY:"top"});
    rect.setCoords();
    rect.set("left",96);
    expect(rect.getBoundingRect().left).toBe(90);
    expect(freshDragBounds(rect).left).toBe(96);
  });
  it("holds an acquired guide instead of oscillating when nearby guides compete",()=>{
    let first=snapAxis([97],[100,105],1);
    expect(first.delta).toBe(3);
    const next=snapAxis([104],[100,105],1,first.anchor);
    expect(next.anchor?.guide).toBe(100);
    expect(next.delta).toBe(-4);
    expect(snapAxis([110],[100,105],1,next.anchor).anchor?.guide).toBe(105);
  });
  it("monotonic drag across an alignment line never moves backward",()=>{
    const rect=new Rect({left:70,top:50,width:20,height:20,strokeWidth:0,originX:"left",originY:"top"});
    rect.setCoords();
    let anchor:SnapAnchor|undefined;
    let previous=-Infinity;
    for(let pointer=70;pointer<=114;pointer+=2){
      rect.set("left",pointer);
      const b=freshDragBounds(rect);
      const result=snapAxis([b.left,b.left+b.width/2,b.left+b.width],[100],1,anchor);
      anchor=result.anchor;
      rect.set("left",rect.left+result.delta);
      rect.setCoords();
      expect(rect.left).toBeGreaterThanOrEqual(previous);
      previous=rect.left;
    }
  });
  it("scales the snap threshold in screen pixels and respects locked axes",()=>{
    expect(snapAxis([80],[100],0.25).delta).toBe(20);
    expect(snapAxis([80],[100],1).delta).toBe(0);
    expect(snapAxis([99],[100],1,undefined,true).delta).toBe(0);
  });
});
