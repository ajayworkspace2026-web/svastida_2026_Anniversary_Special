"use client";
import {useRef,useState} from "react";

type Photo={publicUrl?:string|null;alt_text?:string|null};
export default function ProductAtelierStage({name,images}:{name:string;images:Photo[]}) {
 const [index,select]=useState(0);
 const [broken,mark]=useState<string[]>([]);
 const [zoom,setZoom]=useState(false);
 const start=useRef<number|null>(null);
 const modal=useRef<HTMLDialogElement>(null);
 const list=images.filter(p=>p.publicUrl&&!broken.includes(p.publicUrl));
 const count=list.length;
 if(!count)return <div className="grid aspect-[4/5] place-items-center bg-stone-50">Photo coming soon</div>;
 const current=index%count, photo=list[current];
 function move(step:number){select((current+step+count)%count);setZoom(false)}
 const swipe={
  onTouchStart:(e:React.TouchEvent)=>{start.current=e.touches.length===1?e.touches[0].clientX:null},
  onTouchEnd:(e:React.TouchEvent)=>{if(start.current===null||zoom)return;const dx=e.changedTouches[0].clientX-start.current;if(Math.abs(dx)>55)move(dx<0?1:-1);start.current=null}
 };
 const controls=count>1&&<div className="flex items-center justify-center gap-6 py-2">
 <button type="button" className="p-3" aria-label="Previous photo" onClick={()=>move(-1)}>←</button>
 <span aria-live="polite">{current+1} / {count}</span>
 <button type="button" className="p-3" aria-label="Next photo" onClick={()=>move(1)}>→</button></div>;
 return <div className="min-w-0" onKeyDown={e=>{if(e.key==="ArrowLeft")move(-1);if(e.key==="ArrowRight")move(1)}}>
 <button type="button" aria-label="Enlarge product photo" className="block w-full cursor-zoom-in" {...swipe} onClick={()=>{setZoom(false);modal.current?.showModal()}}>
 <img src={photo.publicUrl!} alt={photo.alt_text||name} onError={()=>mark(old=>[...old,photo.publicUrl!])} className="aspect-[4/5] max-h-[72svh] w-full object-contain" /></button>
 {controls}
 {count>1&&<div className="flex gap-2 overflow-auto p-1">{list.map((p,i)=><button type="button" key={p.publicUrl} aria-label={"Photo "+(i+1)} aria-pressed={i===current} onClick={()=>select(i)} className="shrink-0 border border-stone-200 p-1 aria-pressed:border-black"><img src={p.publicUrl!} alt="" className="h-20 w-16 object-contain" /></button>)}</div>}
 <dialog ref={modal} aria-label="Product photos" className="m-auto h-dvh max-h-none w-screen max-w-none bg-white p-3 text-black">
 <div className="flex justify-between"><button type="button" className="p-3" onClick={()=>setZoom(!zoom)}>{zoom?"Fit image":"Zoom in"}</button><button type="button" className="p-3" onClick={()=>modal.current?.close()}>Close</button></div>
 <div className="h-[calc(100dvh-140px)] overflow-auto" {...swipe}><img src={photo.publicUrl!} alt={photo.alt_text||name} className={zoom?"h-[200%] w-[200%] max-w-none object-contain":"h-full w-full object-contain"} /></div>{controls}</dialog></div>
}