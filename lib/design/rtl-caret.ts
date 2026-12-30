/** Hit-test the actual RTL caret stops, including line wrapping and graphemes. */
export type RtlCaretLine={height:number;right:number;advances:readonly number[];newlineOffset:number};
export function rtlCaretIndex(lines:readonly RtlCaretLine[],x:number,y:number):number{
  if(!lines.length)return 0;
  let index=0,top=0;
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(y<top+line.height||i===lines.length-1){
      let nearest=0,min=Infinity;
      for(let j=0;j<line.advances.length;j++){
        const distance=Math.abs(x-(line.right-line.advances[j]));
        if(distance<min){min=distance;nearest=j;}
      }
      return index+nearest;
    }
    top+=line.height;
    index+=Math.max(0,line.advances.length-1)+line.newlineOffset;
  }
  return index;
}
