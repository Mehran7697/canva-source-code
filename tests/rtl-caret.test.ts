import {describe,it,expect} from "vitest";
import {rtlCaretIndex} from "@/lib/design/rtl-caret";
describe("RTL text caret",()=>{
 const line={height:24,right:100,advances:[0,12,24,36,48],newlineOffset:1};
 it("places the caret at the closest Persian character from right to left",()=>{
   expect(rtlCaretIndex([line],99,12)).toBe(0);
   expect(rtlCaretIndex([line],75,12)).toBe(2);
   expect(rtlCaretIndex([line],53,12)).toBe(4);
 });
 it("clamps to either edge",()=>{
   expect(rtlCaretIndex([line],150,0)).toBe(0);
   expect(rtlCaretIndex([line],0,0)).toBe(4);
 });
 it("keeps the correct grapheme index for later lines",()=>{
   const next={height:24,right:80,advances:[0,10,20,30],newlineOffset:0};
   expect(rtlCaretIndex([line,next],60,30)).toBe(7);
   expect(rtlCaretIndex([{...line,newlineOffset:0},next],60,30)).toBe(6);
 });
});
