"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Returns `false` during SSR and the initial hydration pass, then `true` on
 * the client so auth-dependent UI on statically prerendered pages never
 * mismatches server-rendered HTML.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
