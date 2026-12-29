"use client";
import { useEffect, useRef } from "react";
import { drawFilm, fit, hit, levelOf, moment, shapesOf, type Film, type Frame, type Shape } from "@/lib/film";

/** The picture itself. It repaints only when the moment, the size or the pointer changes. */
export function FilmMap({ film, time, focus, hover, onHover, onPick, label, className }: {
  film: Film | null; time: number; focus?: string; hover?: string | null; onHover?: (slug: string | null) => void; onPick?: (slug: string) => void; label: string; className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const kept = useRef<{ shapes: Shape[]; frame: Frame; w: number; h: number; ratio: number } | null>(null);
  const paint = useRef(() => {});
  useEffect(() => {
    paint.current = () => {
      const k = kept.current, g = canvas.current?.getContext("2d");
      if (!k || !g) return;
      const m = film ? moment(film, time) : null;
      drawFilm(g, k.w, k.h, k.ratio, k.shapes, k.frame, (s) => (film && m ? levelOf(film, s, m) : 0), { drop: focus ? 0.62 : 0.42, focus, hover, faded: !m || m.gap });
    };
    paint.current();
  });
  useEffect(() => {
    if (!film) return;
    const el = canvas.current!;
    const shapes = shapesOf(film.outlines);
    const size = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height), ratio = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return;
      el.width = w * ratio;
      el.height = h * ratio;
      const one = shapes.find((s) => s.slug === focus);
      const all = shapes.reduce<[number, number, number, number]>((b, { box }) => [Math.min(b[0], box[0]), Math.min(b[1], box[1]), Math.max(b[2], box[2]), Math.max(b[3], box[3])], [1e9, 1e9, -1e9, -1e9]);
      kept.current = { shapes, w, h, ratio, frame: fit(one?.box ?? all, w, h, one ? Math.min(w, h) * 0.13 : 6) };
      paint.current();
    });
    size.observe(el);
    return () => size.disconnect();
  }, [film, focus]);
  const find = (e: React.PointerEvent | React.MouseEvent) => {
    const k = kept.current, r = canvas.current!.getBoundingClientRect();
    return k ? hit(canvas.current!.getContext("2d")!, k.shapes, k.frame, e.clientX - r.left, e.clientY - r.top) : null;
  };
  return (
    <canvas
      ref={canvas} role="img" aria-label={label} className={`block w-full ${hover ? "cursor-pointer" : ""} ${className ?? ""}`}
      onPointerMove={onHover && ((e) => { const s = find(e); if (s !== hover) onHover(s); })}
      onPointerLeave={onHover && ((e) => { if (e.pointerType === "mouse") onHover(null); })}
      onClick={onPick && ((e) => { const s = find(e); if (s) onPick(s); })}
    />
  );
}
