"use client";
import { useEffect, useRef } from "react";
import type { Village } from "@/lib/under";
import { Specks, drawUnder, type Look } from "./under-draw";

/** Runs and draws the slice 60 times a second, and rests while it is out of sight. frame moves the village on and says by how many days. */
export function UnderCanvas({ frame, label, onSize }: { frame: (dt: number, time: number) => { look: Omit<Look, "specks" | "time">; went: number }; label: string; onSize?: (w: number, h: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), latest = useRef({ frame, onSize });
  useEffect(() => { latest.current = { frame, onSize }; });
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!;
    let id = 0, before = 0, seen = false, w = 0, h = 0, ratio = 1, specks: Specks | null = null, of: Village | null = null;
    const paint = (time: number) => {
      id = 0;
      const dt = Math.min(0.06, (time - before) / 1000); before = time;
      if (w && h) {
        const { look, went } = latest.current.frame(dt, time);
        if (!specks || of !== look.v) { specks = new Specks(w < 600 ? 520 : 1300); specks.move(look.v, 0); of = look.v; }
        if (went) specks.move(look.v, went);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        drawUnder(g, w, h, ratio, { ...look, specks, time }, getComputedStyle(document.body).fontFamily);
      }
      if (seen && !document.hidden) id = requestAnimationFrame(paint);
    };
    const wake = () => { if (!id && seen && !document.hidden) { before = performance.now(); id = requestAnimationFrame(paint); } };
    const size = new ResizeObserver(([e]) => {
      w = Math.round(e.contentRect.width); h = Math.round(e.contentRect.height); ratio = Math.min(2, devicePixelRatio || 1);
      el.width = w * ratio; el.height = h * ratio; latest.current.onSize?.(w, h); wake();
    });
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    size.observe(el); look.observe(el); document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(id); size.disconnect(); look.disconnect(); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return <canvas ref={canvas} role="img" className="absolute inset-0 h-full w-full" aria-label={label} />;
}
