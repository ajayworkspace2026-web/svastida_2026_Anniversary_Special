"use client";

import { useEffect, useRef, useState } from "react";
import { mountCrimson } from "./crimson";

const looks = [
  ["Neelambari","Royal blue with silver floral vines"],
  ["Sundari","Violet ikat with a peacock border"],
  ["Radha","Rose pink with a violet dupatta"],
  ["Lime-Plum","Lime brocade with plum silk"],
  ["Vermilion","Orange and burgundy with woven birds"],
  ["crimson","Crimson with a patterned ikat dupatta"],
];
function Stage({look}:{look:string}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [status,setStatus]=useState("Loading 3D view…");
  useEffect(()=>{
    const canvas=ref.current!;
    const controller=new AbortController();
    const {signal}=controller;
    const fallback=()=>{if(!signal.aborted)setStatus("Still preview · 3D unavailable");};
    canvas.addEventListener("webglcontextlost",fallback,{signal});
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();
      mountCrimson(canvas,signal,look).then(()=>{
        if(!signal.aborted && canvas.dataset.ready)setStatus("");
        else fallback();
      }).catch(fallback);
    },{rootMargin:"180px"});
    observer.observe(canvas);
    return ()=>{observer.disconnect();controller.abort();};
  },[look]);
  return <div className="rounded-3xl bg-[#1c1c1c] p-3 text-center text-white">
    <canvas ref={ref} aria-label={look+" · Drag or use left and right arrows to rotate"} tabIndex={0}
      className="mx-auto block h-[min(54svh,560px)] w-full touch-pan-y cursor-grab bg-contain bg-center bg-no-repeat active:cursor-grabbing"
      style={{backgroundImage:status?"url(/atelier/"+look+".webp)":"none"}}/>
    <div className="flex min-h-14 items-center justify-center gap-3 text-sm" aria-live="polite">
      {status || ["front","back"].map(side=><button type="button" className="rounded-full border border-white/50 px-5 py-3 capitalize hover:bg-white/10" key={side}
        onClick={()=>ref.current?.dispatchEvent(new Event("atelier-"+side))}>View {side}</button>)}
    </div>
  </div>;
}

export default function Showroom(){
  const [index,select]=useState(0);
  const [look,description]=looks[index];
  return <section id="showroom" aria-label="3D showroom" className="scroll-mt-20 bg-[#f6f2eb] px-5 py-14 md:px-10">
    <div className="mx-auto grid max-w-6xl items-center gap-6 md:grid-cols-2 md:gap-14">
      <div className="md:col-start-2 md:row-start-1">
        <p className="text-xs uppercase tracking-[.28em] text-[#795e30]">3D showroom · 0{index+1} / 06</p>
        <h2 className="mt-4 font-serif text-5xl capitalize" aria-live="polite">{look.replace("-"," & ")}</h2>
        <p className="mt-3 text-neutral-700">{description}</p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {looks.map(([id],i)=><button type="button" key={id} aria-pressed={i===index} onClick={()=>select(i)}
            className="rounded-xl bg-white p-1.5 text-xs capitalize text-black hover:ring-1 aria-pressed:ring-2 aria-pressed:ring-[#89672c]">
            <span aria-hidden="true" className="mb-1 block h-14 rounded-lg bg-[#1c1c1c] bg-contain bg-center bg-no-repeat md:h-28" style={{backgroundImage:"url(/atelier/"+id+".webp)"}}/>
            {id.replace("-"," & ")}
          </button>)}
        </div>
        <p className="mt-5 text-sm text-neutral-700">Drag to turn the garment. These 3D previews approximate the fabric and embroidery.</p>
      </div>
      <Stage key={look} look={look}/>
    </div>
  </section>;
}
