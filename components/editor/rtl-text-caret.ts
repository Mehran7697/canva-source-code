import { IText, util } from "fabric";
import { rtlCaretIndex } from "@/lib/design/rtl-caret";

const patched=new WeakSet<IText>();

/**
 * Fabric 6's pointer hit-test assumes the local x distance runs left-to-right.
 * For right-to-left text its origin is the right edge, so every interior click
 * can return index zero. Derive the index from the same grapheme positions
 * Fabric uses for rendering its caret instead. The inverse transform covers
 * zoom, rotation and flipping, including wrapped Textbox lines.
 */
export function enableRtlTextCaret(text:IText):void{
  if(patched.has(text))return;
  patched.add(text);
  const original=text.getSelectionStartFromPointer;
  text.getSelectionStartFromPointer=function(event){
    if(this.direction!=="rtl"||!this.canvas||this.path)return original.call(this,event);
    const local=this.canvas.getScenePoint(event).transform(util.invertTransform(this.calcTransformMatrix()));
    const lines=this._textLines.map((graphemes,i)=>{
      this.getLineWidth(i);
      const bounds=this.__charBounds[i]??[];
      const advances=Array.from({length:graphemes.length+1},(_,j)=>{
        const advance=bounds[j]?.left??0;
        return Math.max(0,advance-(j===graphemes.length?this._getWidthOfCharSpacing():0));
      });
      return {height:this.getHeightOfLine(i),right:this._getLeftOffset()+this._getLineLeftOffset(i),
        advances,newlineOffset:this.missingNewlineOffset(i)};
    });
    return Math.max(0,Math.min(this._text.length,rtlCaretIndex(lines,local.x,local.y-this._getTopOffset())));
  };
}
