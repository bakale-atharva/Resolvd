"use client";

import { useEffect, type RefObject } from "react";

/** J and K move focus between `[data-row]` elements; Enter opens natively. */
export function useRowKeys(listRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      if (key !== "j" && key !== "k") return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable], [role=dialog]"))
        return;
      const rows = Array.from(
        listRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [],
      );
      if (rows.length === 0) return;
      const current = rows.indexOf(document.activeElement as HTMLElement);
      const next =
        current === -1
          ? 0
          : Math.min(rows.length - 1, Math.max(0, current + (key === "j" ? 1 : -1)));
      event.preventDefault();
      rows[next].focus();
      rows[next].scrollIntoView({ block: "nearest" });
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [listRef]);
}
