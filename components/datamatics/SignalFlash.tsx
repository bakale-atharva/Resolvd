"use client";

import { useState } from "react";

/** Inverts its `relative` parent for a moment when `signature` changes. */
export function SignalFlash({ signature }: { signature: string }) {
  const [initial] = useState(signature);
  const [changed, setChanged] = useState(false);
  if (!changed && signature !== initial) setChanged(true);
  if (!changed) return null;
  return (
    <span
      key={signature}
      aria-hidden
      className="pointer-events-none absolute inset-0 animate-signal bg-white opacity-0 mix-blend-difference"
    />
  );
}
