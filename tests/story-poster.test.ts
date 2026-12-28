import { expect,it } from "vitest";
import { applyStory,buildStory,createStoryPoster } from "@/lib/design/story-poster";
import { parseDesignDoc } from "@/lib/design/types";
import { posterPageDownload } from "@/lib/design/poster-fields";

it("builds 256 unique combinations; changes only the relevant sentence after editing an answer",()=>{
  const doc=createStoryPoster();
  expect(parseDesignDoc(doc).ok).toBe(true);
  expect(buildStory(doc,{})).toBeNull();
  const ids=doc.storyPoster!.questionIds;
  const options=ids.map(id=>doc.posterFields!.find(field=>field.id===id)!.options);
  const all=new Set<string>();
  for (const a of options[0]) for (const b of options[1]) for (const c of options[2]) for (const d of options[3]){
    const lines=buildStory(doc,Object.fromEntries([[ids[0],a],[ids[1],b],[ids[2],c],[ids[3],d]]))!;
    all.add(JSON.stringify(lines));
  }
  expect(all.size).toBe(256);
  const first=Object.fromEntries(ids.map((id,i)=>[id,options[i][0]]));
  const a=buildStory(doc,first)!;
  const b=buildStory(doc,{...first,[ids[2]]:options[2][1]})!;
  expect(Object.keys(a).filter(k=>a[k]!==b[k])).toEqual(["همراه"]);
  const live=applyStory(doc,b);
  expect(live.pages[0].objects.filter(o=>o.storyMock).every(o=>o.visible===false)).toBe(true);
  const contents=posterPageDownload(live,4).pages[0].objects;
  for (const line of Object.values(b)) expect(contents.some(o=>o.text===line)).toBe(true);
  expect(contents.some(o=>o.type==="Group")).toBe(false);
  expect(doc.pages[4].objects.some(o=>String(o.text).includes("{{"))).toBe(true);
});