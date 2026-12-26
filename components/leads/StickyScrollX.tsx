"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Scrolls wide content sideways with a scroll bar that stays on screen. The
 * browser's own bar would sit under the last row, out of sight in a long list.
 */
export function StickyScrollX({ children }: { children: ReactNode }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const content = contentRef.current!;
    const bar = barRef.current!;
    const spacer = spacerRef.current!;

    const measure = () => {
      spacer.style.width = `${content.scrollWidth}px`;
      bar.hidden = content.scrollWidth <= content.clientWidth;
    };
    // Setting an equal scrollLeft fires no event, so the two can't loop.
    const fromContent = () => void (bar.scrollLeft = content.scrollLeft);
    const fromBar = () => void (content.scrollLeft = bar.scrollLeft);

    const observer = new ResizeObserver(measure);
    observer.observe(content);
    for (const child of content.children) observer.observe(child);
    content.addEventListener("scroll", fromContent, { passive: true });
    bar.addEventListener("scroll", fromBar, { passive: true });
    return () => {
      observer.disconnect();
      content.removeEventListener("scroll", fromContent);
      bar.removeEventListener("scroll", fromBar);
    };
  }, []);

  return (
    <>
      <div ref={contentRef} className="overflow-x-auto [scrollbar-width:none]">
        {children}
      </div>
      <div
        ref={barRef}
        aria-hidden
        tabIndex={-1}
        className="sticky bottom-0 z-30 overflow-x-scroll overflow-y-hidden border-t border-rule bg-background [scrollbar-color:var(--muted-foreground)_transparent] [scrollbar-width:auto]"
      >
        <div ref={spacerRef} className="h-px" />
      </div>
    </>
  );
}
