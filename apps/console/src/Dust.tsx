/**
 * Ambient dust layer behind the whole app — the same fine, quiet field the
 * landing page and the docs site draw (`landing/dust.ts`), with the same
 * defaults so the three surfaces match. Under reduced motion the layer is not
 * rendered at all.
 */
import { useEffect, useRef } from "react";
import { mountDust, reducedMotion } from "./landing/dust";

export function Dust() {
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

  return <canvas ref={ref} className="bg-dust" aria-hidden="true" />;
}
