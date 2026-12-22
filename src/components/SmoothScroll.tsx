"use client";

import { ReactLenis } from "lenis/react";

/** Standard on every site: inertia scroll (the page glides and eases to a stop). Off for reduced motion. */
export default function SmoothScroll() {
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return <ReactLenis root options={{ lerp: 0.1, wheelMultiplier: 1, anchors: true }} />;
}
