// @vitest-environment jsdom
import { act,createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect,it,vi } from "vitest";
import { CampaignSettingsTabs,CAMPAIGN_SETTINGS,type CampaignSettingsSection } from "@/components/editor/campaign-settings-tabs";
it("shows six distinct accessible tabs and moves keyboard selection in RTL order",async()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const host=document.body.appendChild(document.createElement("div")),root=createRoot(host);
  const change=vi.fn();
  const render=(section:CampaignSettingsSection)=>act(async()=>root.render(createElement(CampaignSettingsTabs,{section,onChange:change})));
  try {
    await render("text");
    const tabs=Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs).toHaveLength(6);
    expect(new Set(CAMPAIGN_SETTINGS.map(item=>item.accent)).size).toBe(6);
    expect(tabs.every(tab=>!!tab.querySelector("svg"))).toBe(true);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    await act(async()=>tabs[0].dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true})));
    expect(change).toHaveBeenLastCalledWith("question");
    await render("background");
    expect(tabs[5].getAttribute("aria-selected")).toBe("true");
    expect(tabs[0].getAttribute("aria-selected")).toBe("false");
    await act(async()=>tabs[3].click());
    expect(change).toHaveBeenLastCalledWith("media");
  }finally{await act(async()=>root.unmount());host.remove();vi.unstubAllGlobals()}
});
