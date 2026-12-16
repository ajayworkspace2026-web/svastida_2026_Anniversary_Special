"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { mountCrimson } from "./crimson";

export default function AtelierHero() {
  const modelRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    if (modelRef.current) {
      void mountCrimson(modelRef.current, controller.signal).catch(() => {
        // Keep the transparent poster when WebGL or the asset is unavailable.
      });
    }
    return () => controller.abort();
  }, []);

  return (
    <section className="relative min-h-[92vh] overflow-hidden bg-[#0b0b0b] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_35%,rgba(210,181,107,.2),transparent_24%),radial-gradient(circle_at_10%_85%,rgba(255,255,255,.06),transparent_30%)]" />
      <div className="absolute left-6 top-24 z-20 md:left-10">
        <p className="text-[10px] uppercase tracking-[0.4em] text-[#d2b56b]">Svastida Atelier / 2026</p>
      </div>

      <div className="relative z-10 mx-auto grid min-h-[92vh] max-w-7xl items-center px-6 pb-14 pt-28 md:grid-cols-[0.9fr_1.1fr] md:px-10">
        <div className="max-w-xl">
          <p className="animate-fade-up text-xs font-semibold uppercase tracking-[0.35em] text-[#d2b56b]">
            Fashion in your hands
          </p>
          <h1 className="animate-fade-up-delay-1 mt-5 text-[clamp(3rem,10vw,7.2rem)] leading-[0.9] tracking-[-0.04em] break-words">
            Wear the
            <br />
            <span className="text-[#e8d5ae]">extraordinary.</span>
          </h1>
          <p className="animate-fade-up-delay-2 mt-7 max-w-md text-sm leading-7 text-white/65 md:text-base">
            A digital atelier for expressive Indian fashion — discover curated pieces, shape your fit,
            and turn your own fabric into a new silhouette.
          </p>

          <div className="animate-fade-up-delay-3 mt-9 flex flex-wrap gap-3">
            <Link
              href="/collections"
              className="rounded-full bg-[#ead9b5] px-7 py-3.5 text-sm font-semibold text-[#111] transition hover:-translate-y-1"
            >
              Explore collections
            </Link>
            <Link
              href="/customise"
              className="rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-sm font-semibold backdrop-blur-md transition hover:-translate-y-1 hover:bg-white/10"
            >
              Create with my fabric
            </Link>
          </div>

          <div className="mt-12 grid max-w-md grid-cols-3 border-t border-white/10 pt-5 text-[11px] uppercase tracking-[0.2em] text-white/40">
            <span>Curated</span>
            <span>Custom fit</span>
            <span>Made to order</span>
          </div>
        </div>

        <div className="relative mt-8 h-[58svh] min-h-[360px] md:mt-0 md:h-[76svh] md:min-h-[480px]">
          <div aria-hidden="true" className="absolute inset-x-[8%] top-[9%] bottom-[14%] rounded-full border border-[#e8d5ae]/15 bg-[radial-gradient(ellipse,#c69c5233,transparent_72%)]" />
          <div className="absolute inset-x-0 top-0 bottom-10">
            <canvas
              ref={modelRef}
              tabIndex={0}
              aria-label="Crimson lehenga on a mannequin. Drag or use arrow keys to rotate. Press Home to reset."
              className="peer absolute inset-0 z-10 h-full w-full touch-pan-y opacity-0 data-[ready=true]:cursor-grab data-[ready=true]:opacity-100 active:cursor-grabbing"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-contain bg-center bg-no-repeat peer-data-[ready=true]:hidden" style={{ backgroundImage: "url(/atelier/crimson.webp)" }} />
            <div className="absolute inset-x-0 -bottom-10 hidden items-center justify-center gap-3 text-xs text-[#e8d5ae] peer-data-[ready=true]:flex">
              <button type="button" className="rounded-full border border-[#e8d5ae]/40 px-4 py-2 hover:bg-white/10" onClick={() => modelRef.current?.dispatchEvent(new Event("atelier-front"))}>Front</button>
              <span className="text-[10px] uppercase tracking-[0.16em]">Drag to rotate</span>
              <button type="button" className="rounded-full border border-[#e8d5ae]/40 px-4 py-2 hover:bg-white/10" onClick={() => modelRef.current?.dispatchEvent(new Event("atelier-back"))}>Back</button>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#d2b56b]/50 to-transparent" />
    </section>
  );
}

