"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// The preview of a printed paper with a zoom, so the Dean can see the whole paper at once (or come close to read it) before he prints or saves it.
// The paper is drawn at one fixed width and scaled, so it looks the same at every zoom. "Fit width" and "Whole page" choose the zoom by themselves.
// A Letter sheet at 96 dpi (8.5 x 11 inches; landscape is 11 inches wide), so the preview is the size of the paper itself before it is scaled.
const PORTRAIT_WIDTH = 816;
const LANDSCAPE_WIDTH = 1056;
const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
const PADDING = 16;

type Mode = "width" | "page" | number;

const clamp = (value: number) => Math.min(2, Math.max(0.2, value));

export default function ZoomFrame({ children, caption, landscape = false }: { children: ReactNode; caption: string; landscape?: boolean }) {
  const BASE_WIDTH = landscape ? LANDSCAPE_WIDTH : PORTRAIT_WIDTH;
  const box = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("width");
  const [size, setSize] = useState({ boxW: 0, boxH: 0, paperH: 0 });

  // The room the paper has and the height it needs, kept up to date (the paper changes when a choice above it changes).
  useEffect(() => {
    const measure = () => setSize({ boxW: box.current?.clientWidth ?? 0, boxH: box.current?.clientHeight ?? 0, paperH: paper.current?.offsetHeight ?? 0 });
    measure();

    const observer = new ResizeObserver(measure);
    if (box.current) observer.observe(box.current);
    if (paper.current) observer.observe(paper.current);

    return () => observer.disconnect();
  }, []);

  const ready = size.boxW > 0 && size.paperH > 0;
  const fitWidth = ready ? (size.boxW - PADDING * 2) / BASE_WIDTH : 1;
  const fitPage = ready ? Math.min(fitWidth, (size.boxH - PADDING * 2) / size.paperH) : 1;
  const scale = clamp(mode === "width" ? fitWidth : mode === "page" ? fitPage : mode);

  function step(direction: 1 | -1) {
    const next = direction === 1 ? STEPS.find((s) => s > scale + 0.01) : [...STEPS].reverse().find((s) => s < scale - 0.01);
    if (next) setMode(next);
  }

  const button = "rounded-md border border-[#dfe8df] bg-white px-3 py-1.5 text-sm font-semibold text-[#123f2b] transition hover:bg-[#edf9e9] disabled:opacity-40";
  const active = (on: boolean) => `${button} ${on ? "border-[#123f2b] bg-[#edf9e9]" : ""}`;

  return (
    <div className="flex min-h-[20rem] flex-1 flex-col overflow-hidden rounded-xl bg-[#eef2ee] lg:min-h-0">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#dfe8df] bg-white/70 px-3 py-2">
        <button type="button" onClick={() => step(-1)} disabled={scale <= STEPS[0] + 0.01} aria-label="Zoom out" className={button}>
          −
        </button>
        <span className="w-14 text-center text-sm font-semibold text-[#203028]" aria-live="polite">
          {Math.round(scale * 100)}%
        </span>
        <button type="button" onClick={() => step(1)} disabled={scale >= STEPS[STEPS.length - 1] - 0.01} aria-label="Zoom in" className={button}>
          +
        </button>
        <button type="button" onClick={() => setMode("width")} className={active(mode === "width")}>
          Fit width
        </button>
        <button type="button" onClick={() => setMode("page")} className={active(mode === "page")}>
          Whole page
        </button>
        <button type="button" onClick={() => setMode(1)} className={active(mode === 1)}>
          100%
        </button>
        <span className="ml-auto hidden text-xs text-[#7b877f] sm:inline">{caption}</span>
      </div>

      <div ref={box} className="min-h-0 flex-1 overflow-auto p-4">
        <div className="mx-auto" style={{ width: BASE_WIDTH * scale, height: size.paperH ? size.paperH * scale : undefined }}>
          <div ref={paper} style={{ width: BASE_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
