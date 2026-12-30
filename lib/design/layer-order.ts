export type LayerOrderDirection = "forward" | "backward" | "front" | "back";

/**
 * Stack is bottom-first. For a single selection in the campaign editor, use
 * the nearest visible overlapping layer if one exists, otherwise one stack
 * step. A background image stays below editable content. Multiple selected
 * layers retain their relative order even at the ends of the stack.
 */
export function planLayerOrder<T>(
  stack:readonly T[], selected:readonly T[], direction:LayerOrderDirection,
  fixed:(layer:T)=>boolean=()=>false,
  overlaps?:(a:T,b:T)=>boolean,
):T[]{
  const moving=new Set(selected.filter(item=>stack.includes(item)&&!fixed(item)));
  if(!moving.size)return [...stack];
  const base=stack.filter(fixed), layers=stack.filter(item=>!fixed(item));
  const targets=layers.filter(item=>moving.has(item));
  if(direction==="front")return [...base,...layers.filter(item=>!moving.has(item)),...targets];
  if(direction==="back")return [...base,...targets,...layers.filter(item=>!moving.has(item))];
  const step=direction==="forward"?1:-1;
  if(targets.length===1&&overlaps){
    const target=targets[0], from=layers.indexOf(target);
    let to=from+step;
    if(to<0||to>=layers.length)return [...stack];
    for(let i=to;i>=0&&i<layers.length;i+=step){if(overlaps(target,layers[i])){to=i;break;}}
    layers.splice(from,1); layers.splice(to,0,target);
    return [...base,...layers];
  }
  if(step===1)targets.reverse();
  for(const target of targets){
    const from=layers.indexOf(target),to=from+step;
    if(to<0||to>=layers.length||moving.has(layers[to]))continue;
    [layers[from],layers[to]]=[layers[to],layers[from]];
  }
  return [...base,...layers];
}
