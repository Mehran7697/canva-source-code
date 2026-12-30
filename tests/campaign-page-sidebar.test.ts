// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { CampaignPageSidebar, campaignRowHeight } from "@/components/editor/campaign-page-sidebar";
import type { PageInfo } from "@/components/editor/engine";
vi.mock("@/components/design-preview",()=>({DesignPreview:()=>createElement("img",{alt:""})}));
it("pins start and finish around the independently scrollable content list, and exposes append", async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const pages:PageInfo[]=Array.from({length:16},(_,i)=>({id:"p"+i,background:"#fff",data:{id:"p"+i,background:"#fff",objects:[],flowRole:i===0?"start":i===15?"end":"content"}}));
  const select=vi.fn(),append=vi.fn(),move=vi.fn();
  const host=document.body.appendChild(document.createElement("div")),root=createRoot(host);
  const render=(activeIndex:number,busy=false)=>act(async()=>root.render(createElement(CampaignPageSidebar,{pages,activeIndex,width:900,height:1200,busy,onSelect:select,onAppend:append,onMove:move})));
  try{
    await render(14);
    const nav=host.querySelector("nav")!;
    const start=nav.querySelector<HTMLButtonElement>('[data-campaign-pinned="start"] button')!;
    const end=nav.querySelector<HTMLButtonElement>('[data-campaign-pinned="end"] button:last-child')!;
    const middle=nav.querySelector('[aria-label="صفحات محتوای پویش"]')!;
    const plus=nav.querySelector<HTMLButtonElement>('[aria-label="افزودن صفحه قبل از پایان"]')!;
    expect(middle.querySelectorAll("button")).toHaveLength(14);
    const buttons = Array.from(middle.querySelectorAll("button"));
    expect(buttons.every(button=>button.draggable && button.hasAttribute("data-campaign-page-card"))).toBe(true);
    expect(nav.querySelectorAll("img")).toHaveLength(16);
    expect(buttons.every(button=>button.textContent?.includes("محتوا"))).toBe(true);
    expect(start.draggable || end.draggable || plus.draggable).toBe(false);
    const dataTransfer = {setData:vi.fn(),effectAllowed:"",dropEffect:""};
    // Simulate each row's visible midpoint; hovering between rows expands exactly that slot.
    buttons.forEach((button,i)=>vi.spyOn(button,"getBoundingClientRect").mockReturnValue({x:0,y:i*44,top:i*44,bottom:i*44+40,left:0,right:200,width:200,height:40,toJSON:()=>({})} as DOMRect));
    const drag=(type:string,clientY=0)=>Object.assign(new Event(type,{bubbles:true,cancelable:true}),{dataTransfer,clientY,clientX:100});
    await act(async()=>{buttons[0].dispatchEvent(drag("dragstart"));buttons[2].dispatchEvent(drag("dragover",130));});
    const gap=middle.querySelector('[data-campaign-drop-slot="3"]')!;
    expect(gap.getAttribute("data-active")).toBe("true");
    expect(gap.classList.contains("h-8")).toBe(true);
    expect(move).not.toHaveBeenCalled();
    await act(async()=>{buttons[2].dispatchEvent(drag("drop",130));});
    expect(move.mock.calls).toEqual([[1,3]]);
    expect(middle.querySelector('[data-active="true"]')).toBeNull();
    await act(async()=>{buttons[3].dispatchEvent(drag("dragstart"));buttons[0].dispatchEvent(drag("dragover",4));});
    expect(middle.querySelector('[data-campaign-drop-slot="0"]')?.getAttribute("data-active")).toBe("true");
    await act(async()=>{buttons[0].dispatchEvent(drag("drop",4));});
    expect(move.mock.calls).toEqual([[1,3],[4,1]]);
    await act(async()=>{buttons[0].dispatchEvent(drag("dragstart"));buttons[2].dispatchEvent(drag("dragover",130));buttons[0].dispatchEvent(drag("dragend"));});
    expect(middle.querySelector('[data-active="true"]')).toBeNull();
    expect(move.mock.calls).toEqual([[1,3],[4,1]]);
    await act(async()=>{buttons[0].dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",altKey:true,bubbles:true}));});
    expect(move.mock.calls).toEqual([[1,3],[4,1],[1,2]]);
    expect(middle.contains(start)).toBe(false);expect(middle.contains(end)).toBe(false);expect(middle.contains(plus)).toBe(false);
    expect(middle.querySelector('[aria-current="page"]')).toBe(buttons.at(-1));
    await act(async()=>{start.click();end.click();plus.click();});
    expect(select.mock.calls).toEqual([[0],[15]]);expect(append).toHaveBeenCalledOnce();
    await render(15,true);
    expect(end.getAttribute("aria-current")).toBe("page");
    expect([...nav.querySelectorAll("button")].every(button=>button.disabled)).toBe(true);
  }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals()}
});

it("fits four middle rows, then compacts to fit five and stops shrinking",()=>{const four=campaignRowHeight(594,4),five=campaignRowHeight(594,5);expect(four*6+106).toBeLessThanOrEqual(594);expect(five*7+110).toBeLessThanOrEqual(594);expect(five).toBeLessThan(four);expect(campaignRowHeight(594,30)).toBe(five);expect(campaignRowHeight(100,20)).toBe(48);});
