/**
 * Terminal typing reveal for static <pre> blocks: the full text lives in the
 * markup and stays in the DOM until the block is about to scroll into view,
 * so the content is always there for readers that never scroll — and for
 * crawlers, which would otherwise read an empty block. A first observer hides
 * the text while the block is still off-screen; a second one types it back
 * character by character the first time it enters view — once per element per
 * page load (a dataset flag), so re-typing only happens on a fresh load.
 *
 * The reveal truncates each existing text node back and forth instead of
 * appending nodes, so span colors and classes are preserved while typing and
 * the block never grows. A blinking caret rides at the typing head.
 * prefers-reduced-motion renders the full content instantly, with no observer.
 */

const ROOT_MARGIN = "0px 0px -15% 0px";
const HIDE_MARGIN = "0px 0px 30% 0px";
const CHARS_PER_SECOND = 160;
const MAX_SECONDS = 4.5;
const DT_CAP_MS = 50;

type Piece =
  | { kind: "text"; node: Text; full: string; start: number }
  | { kind: "leaf"; el: HTMLElement; start: number };

/**
 * Flatten the block into text nodes and leaf elements (like the static caret)
 * in document order. `start` is the character offset where each piece begins.
 */
function piecesOf(root: HTMLElement): { pieces: Piece[]; total: number } {
  const pieces: Piece[] = [];
  let offset = 0;
  const visit = (parent: Node): void => {
    for (const child of parent.childNodes) {
      if (child instanceof Text) {
        if (child.data.length > 0) {
          pieces.push({ kind: "text", node: child, full: child.data, start: offset });
          offset += child.data.length;
        }
      } else if (child instanceof HTMLElement) {
        if (child.childNodes.length === 0) {
          pieces.push({ kind: "leaf", el: child, start: offset });
        } else {
          visit(child);
        }
      }
    }
  };
  visit(root);
  return { pieces, total: offset };
}

/**
 * Prepare `el` to type its content into view. Returns a cleanup that restores
 * the full content and drops the observer/animation (also used by React
 * StrictMode remounts and teardown).
 */
export function typeOnScroll(el: HTMLElement): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof IntersectionObserver === "undefined" || el.dataset["typed"] !== undefined) {
    return () => {};
  }

  const { pieces, total } = piecesOf(el);
  if (total === 0) return () => {};

  const showAll = (): void => {
    for (const piece of pieces) {
      if (piece.kind === "text") piece.node.data = piece.full;
      else piece.el.style.visibility = "";
    }
  };
  const hideAll = (): void => {
    for (const piece of pieces) {
      if (piece.kind === "text") piece.node.data = "";
      else piece.el.style.visibility = "hidden";
    }
  };

  // Reserve the final size, then hide — but only once `cover` reports the
  // block nearing the viewport, so the text stays readable until then. A pane
  // rendered display:none (an inactive tab) has no box and never intersects;
  // when its tab shows it, `hide` measures, reserves and hides synchronously
  // inside the observer callback, before the next paint.
  let hidden = false;
  const hide = (): void => {
    if (hidden) return;
    hidden = true;
    if (el.offsetHeight > 0) el.style.minHeight = `${el.offsetHeight}px`;
    hideAll();
  };

  const cursor = el.ownerDocument.createElement("span");
  cursor.className = "term-caret";
  cursor.setAttribute("aria-hidden", "true");

  let raf: number | undefined;
  let shown = 0;
  let index = 0;
  let last = 0;
  const cps = Math.max(CHARS_PER_SECOND, total / MAX_SECONDS);

  const finish = (): void => {
    if (raf !== undefined) cancelAnimationFrame(raf);
    cursor.remove();
    showAll();
  };

  const tick = (now: number): void => {
    const dt = Math.min(now - last, DT_CAP_MS);
    last = now;
    shown += (dt / 1000) * cps;
    const n = Math.floor(shown);
    while (index < pieces.length - 1 && (pieces[index + 1]?.start ?? Infinity) <= n) {
      index += 1;
    }
    for (let i = 0; i <= index; i += 1) {
      const piece = pieces[i];
      if (!piece) continue;
      if (piece.kind === "text") {
        const want = Math.max(0, Math.min(n - piece.start, piece.full.length));
        if (piece.node.data.length !== want) piece.node.data = piece.full.slice(0, want);
      } else {
        piece.el.style.visibility = n >= piece.start ? "" : "hidden";
      }
    }
    const current = pieces[index];
    if (current) {
      const anchor: Node = current.kind === "text" ? current.node : current.el;
      anchor.parentNode?.insertBefore(cursor, anchor.nextSibling);
    }
    if (n >= total) finish();
    else raf = requestAnimationFrame(tick);
  };

  // Empties the text while the block is still below the fold (HIDE_MARGIN
  // reaches past the point where ROOT_MARGIN starts typing), so the user
  // never sees it vanish and the DOM keeps the full content until then.
  const cover = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      cover.disconnect();
      hide();
    },
    { rootMargin: HIDE_MARGIN },
  );
  cover.observe(el);

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      cover.disconnect();
      el.dataset["typed"] = "1";
      hide();
      last = performance.now();
      raf = requestAnimationFrame(tick);
    },
    { rootMargin: ROOT_MARGIN },
  );
  observer.observe(el);

  return () => {
    observer.disconnect();
    cover.disconnect();
    finish();
  };
}
