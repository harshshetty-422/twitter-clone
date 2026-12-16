"use client";

import { useEffect, useId, useRef } from "react";

const APPROVED_ARTWORK = "/brand/twittr-double-outline-wide.svg";

const RESTING_POINT = { x: 366, y: 462 };
const VIEW_BOX = { x: 270, y: 386, width: 194, height: 160 };

export function BrandArtwork({ compact = false }: { compact?: boolean }) {
  const id = useId().replace(/:/g, "");
  const gradients = useRef<SVGRadialGradientElement[]>([]);
  const highlights = useRef<SVGUseElement[]>([]);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = matchMedia("(pointer: fine)");
    const current = { ...RESTING_POINT };
    const target = { ...RESTING_POINT };
    let resting = true;
    let staticMode = reducedMotion.matches || !finePointer.matches;

    const setOpacity = (value: string) => {
      highlights.current.forEach((path) => {
        path.style.opacity = value;
      });
    };
    const paint = () => {
      const interpolation = 0.16;
      current.x += (target.x - current.x) * interpolation;
      current.y += (target.y - current.y) * interpolation;
      gradients.current.forEach((gradient) => {
        gradient.setAttribute("cx", String(current.x));
        gradient.setAttribute("cy", String(current.y));
      });
      const complete = Math.abs(target.x - current.x) < 0.15 && Math.abs(target.y - current.y) < 0.15;
      if (!complete) {
        frame.current = requestAnimationFrame(paint);
        return;
      }
      current.x = target.x;
      current.y = target.y;
      frame.current = null;
      if (resting) setOpacity("0.2");
    };
    const requestPaint = () => {
      if (frame.current === null) frame.current = requestAnimationFrame(paint);
    };

    const move = (event: PointerEvent) => {
      if (staticMode) return;
      // This maps the entire page, including the auth column, into the padded
      // artwork coordinate system instead of relying on SVG-local input.
      target.x = VIEW_BOX.x + (event.clientX / window.innerWidth) * VIEW_BOX.width;
      target.y = VIEW_BOX.y + (event.clientY / window.innerHeight) * VIEW_BOX.height;
      resting = false;
      setOpacity("1");
      requestPaint();
    };
    const leave = (event: PointerEvent) => {
      if (staticMode) return;
      if (event.relatedTarget !== null) return;
      target.x = RESTING_POINT.x;
      target.y = RESTING_POINT.y;
      resting = true;
      requestPaint();
    };

    const stopFrame = () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
    const updateInputMode = () => {
      staticMode = reducedMotion.matches || !finePointer.matches;
      stopFrame();
      target.x = RESTING_POINT.x;
      target.y = RESTING_POINT.y;
      current.x = RESTING_POINT.x;
      current.y = RESTING_POINT.y;
      if (staticMode) setOpacity("0.28");
      else { setOpacity("0.2"); requestPaint(); }
    };
    const resume = () => {
      // Browsers cancel queued frames while a history entry is frozen. Clear
      // the ref so an existing listener can schedule fresh illumination.
      stopFrame();
      updateInputMode();
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerout", leave);
    if (staticMode) setOpacity("0.28");
    reducedMotion.addEventListener("change", updateInputMode);
    finePointer.addEventListener("change", updateInputMode);
    window.addEventListener("pageshow", resume);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerout", leave);
      reducedMotion.removeEventListener("change", updateInputMode);
      finePointer.removeEventListener("change", updateInputMode);
      window.removeEventListener("pageshow", resume);
      stopFrame();
    };
  }, []);

  const collectGradient = (node: SVGRadialGradientElement | null) => {
    if (node && !gradients.current.includes(node)) gradients.current.push(node);
  };
  const collectHighlight = (node: SVGUseElement | null) => {
    if (node && !highlights.current.includes(node)) highlights.current.push(node);
  };
  const outer = `${id}-outer`;
  const inner = `${id}-inner`;

  return (
    <svg aria-hidden="true" viewBox={`${VIEW_BOX.x} ${VIEW_BOX.y} ${VIEW_BOX.width} ${VIEW_BOX.height}`} data-slot="brand-artwork" className={`h-auto w-full overflow-visible ${compact ? "max-w-[275px]" : ""}`}>
      <defs>
        {[outer, inner].map((gradientId) => (
          <radialGradient key={gradientId} ref={collectGradient} id={gradientId} gradientUnits="userSpaceOnUse" cx={RESTING_POINT.x} cy={RESTING_POINT.y} r="42">
            <stop offset="0" stopColor="var(--foreground)" stopOpacity="0.88" />
            <stop offset="0.38" stopColor="var(--foreground)" stopOpacity="0.5" />
            <stop offset="1" stopColor="var(--foreground)" stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <use href={`${APPROVED_ARTWORK}#outer`} fill="none" stroke="currentColor" className="text-[#8498a6] opacity-[0.22] dark:text-[#9aa7b0] dark:opacity-[0.18]" />
      <use href={`${APPROVED_ARTWORK}#inner`} fill="none" stroke="currentColor" className="text-[#71899b] opacity-[0.22] dark:text-[#b0bbc2] dark:opacity-[0.18]" />
      <use ref={collectHighlight} href={`${APPROVED_ARTWORK}#outer`} fill="none" stroke={`url(#${outer})`} opacity="0.2" className="transition-opacity duration-200 motion-reduce:transition-none" />
      <use ref={collectHighlight} href={`${APPROVED_ARTWORK}#inner`} fill="none" stroke={`url(#${inner})`} opacity="0.2" className="transition-opacity duration-200 motion-reduce:transition-none" />
    </svg>
  );
}
