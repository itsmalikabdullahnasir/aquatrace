"use client";
import { useEffect, useRef } from "react";
import { draw, type View } from "@/lib/scene";
import { useMotion } from "./Motion";

/** Draws the cut-open farm 60 times a second, and rests while it is out of sight. */
export function Scene({ view, label, className, onTap }: { view: (time: number, still: boolean) => View; label: string; className?: string; onTap?: (x: number, width: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  const latest = useRef({ view, motion });
  useEffect(() => { latest.current = { view, motion }; });
  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    let frame = 0, seen = false, w = 0, h = 0, ratio = 1;
    const paint = (time: number) => {
      frame = 0;
      if (w && h) {
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw(g, w, h, ratio, latest.current.view(time, !latest.current.motion), getComputedStyle(document.body).fontFamily);
      }
      if (seen && !document.hidden) frame = requestAnimationFrame(paint);
    };
    const wake = () => { if (!frame && seen && !document.hidden) frame = requestAnimationFrame(paint); };
    const size = new ResizeObserver(([e]) => {
      w = Math.round(e.contentRect.width);
      h = Math.round(e.contentRect.height);
      ratio = Math.min(2, devicePixelRatio || 1);
      el.width = w * ratio;
      el.height = h * ratio;
      wake();
    });
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    size.observe(el);
    look.observe(el);
    document.addEventListener("visibilitychange", wake);
    return () => { cancelAnimationFrame(frame); size.disconnect(); look.disconnect(); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return (
    <canvas
      ref={canvas} role="img" aria-label={label} className={`block w-full ${onTap ? "cursor-pointer" : ""} ${className ?? ""}`}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onTap?.(e.clientX - r.left, r.width); }}
    />
  );
}
