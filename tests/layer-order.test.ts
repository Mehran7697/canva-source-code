import {describe,it,expect} from "vitest";
import {planLayerOrder} from "@/lib/design/layer-order";
const stack=["background","circle","text","button","icon","header"];
const fixed=(id:string)=>id==="background";
const overlap=(a:string,b:string)=>a==="circle"&&b==="icon";
describe("layer ordering",()=>{
 it("moves ahead of the nearest covering object instead of unrelated layers",()=>{
   expect(planLayerOrder(stack,["circle"],"forward",fixed,overlap)).toEqual(["background","text","button","icon","circle","header"]);
 });
 it("moves back behind the nearest overlaid object",()=>{
   expect(planLayerOrder(["background","icon","text","circle","header"],["circle"],"backward",fixed,overlap)).toEqual(["background","circle","icon","text","header"]);
 });
 it("falls back to an adjacent step when nothing overlaps",()=>{
   expect(planLayerOrder(stack,["text"],"forward",fixed,overlap)).toEqual(["background","circle","button","text","icon","header"]);
 });
 it("keeps background fixed and preserves selected stacking at either edge",()=>{
   expect(planLayerOrder(stack,["circle"],"back",fixed)).toEqual(stack);
   expect(planLayerOrder(stack,["icon","header"],"forward",fixed)).toEqual(stack);
   expect(planLayerOrder(stack,["circle","text"],"backward",fixed)).toEqual(stack);
   expect(planLayerOrder(stack,["circle","icon"],"front",fixed)).toEqual(["background","text","button","header","circle","icon"]);
 });
 it("moves adjacent multi-selection without inverting it",()=>{
   expect(planLayerOrder(stack,["circle","text"],"forward",fixed)).toEqual(["background","button","circle","text","icon","header"]);
 });
});
