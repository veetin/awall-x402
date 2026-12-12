import { useEffect, useRef } from "react";
import { mountDust, reducedMotion } from "./dust.js";

/**
 * Background layer of drifting dust, behind all content of the box that holds
 * it: fixed to the viewport as `bg-dust`, or pinned to an element as
 * `console-dust` inside the preview's console-frame. Under reduced motion the
 * layer is not rendered at all.
 */
export function Dust({ className = "bg-dust" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    return mountDust(canvas);
  }, []);

  // Read once, on the first render: a preference that changes mid-session
  // takes effect on the next load, and the canvas never appears or vanishes
  // under the layout.
  if (reducedMotion()) return null;

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
