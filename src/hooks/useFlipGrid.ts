import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

interface ContentRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const DARKROOM_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const GLIDE_DURATION_MS = 280;
const ENTER_DURATION_MS = 250;
const STAGGER_STEP_MS = 25;
const MAX_STAGGER_ITEMS = 12;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function measureContentRect(el: HTMLElement, container: HTMLElement): ContentRect {
  const elRect = el.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  return {
    left: elRect.left - cRect.left + container.scrollLeft,
    top: elRect.top - cRect.top + container.scrollTop,
    width: elRect.width,
    height: elRect.height,
  };
}

function isRectNearViewport(rect: ContentRect, container: HTMLElement): boolean {
  const margin = 240;
  const viewTop = container.scrollTop - margin;
  const viewBottom = container.scrollTop + container.clientHeight + margin;
  const rectBottom = rect.top + rect.height;
  return rectBottom >= viewTop && rect.top <= viewBottom;
}

export interface UseFlipGridOptions {
  containerRef: RefObject<HTMLElement | null>;
  filterKey: string;
  itemIdsKey: string;
  layoutKey: string;
}

/**
 * Lightweight, dependency-free FLIP layout & staggered scale-in hook.
 * - Switching `filterKey` (album, smart view, semantic query) plays a crisp
 *   staggered scale-in entrance across the first visible cards.
 * - Changing `layoutKey` / `itemIdsKey` within the same collection glides
 *   remaining cards smoothly to their new positions using GPU transforms and
 *   gently scales in newly revealed items.
 */
export function useFlipGrid({
  containerRef,
  filterKey,
  itemIdsKey,
  layoutKey,
}: UseFlipGridOptions) {
  const nodeMapRef = useRef<Map<string, HTMLElement>>(new Map());
  const prevRectsRef = useRef<Map<string, ContentRect>>(new Map());
  const prevFilterKeyRef = useRef<string | null>(null);
  const prevLayoutKeyRef = useRef<string | null>(null);
  const prevIdsKeyRef = useRef<string | null>(null);
  const activeAnimationsRef = useRef<Set<Animation>>(new Set());
  const latestOriginOwnerRef = useRef<WeakMap<HTMLElement, Animation>>(new WeakMap());
  const savedOriginRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());

  const registerItemRef = useCallback(
    (id: string) => (node: HTMLElement | null) => {
      if (node) {
        nodeMapRef.current.set(id, node);
      } else {
        nodeMapRef.current.delete(id);
      }
    },
    []
  );

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const orderedIds = itemIdsKey ? itemIdsKey.split(",") : [];
    const reduced = prefersReducedMotion();

    // Cancel any in-flight animations before measuring clean final layout boxes
    for (const anim of activeAnimationsRef.current) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animations
      }
    }
    activeAnimationsRef.current.clear();

    const nextRects = new Map<string, ContentRect>();
    for (const id of orderedIds) {
      const el = nodeMapRef.current.get(id);
      if (!el) continue;
      nextRects.set(id, measureContentRect(el, container));
    }

    const isInitialMount = prevFilterKeyRef.current === null;
    const filterChanged = !isInitialMount && prevFilterKeyRef.current !== filterKey;
    const layoutChanged =
      !isInitialMount &&
      (prevLayoutKeyRef.current !== layoutKey || prevIdsKeyRef.current !== itemIdsKey);

    if (!reduced && typeof HTMLElement.prototype.animate === "function") {
      if (isInitialMount || filterChanged) {
        let staggerIdx = 0;
        for (const id of orderedIds) {
          const el = nodeMapRef.current.get(id);
          const rect = nextRects.get(id);
          if (!el || !rect) continue;
          if (!isRectNearViewport(rect, container)) continue;

          const delay = Math.min(staggerIdx, MAX_STAGGER_ITEMS - 1) * STAGGER_STEP_MS;
          staggerIdx += 1;

          const anim = el.animate(
            [
              {
                opacity: 0,
                transform: "translate3d(0, 8px, 0) scale(0.97)",
              },
              {
                opacity: 1,
                transform: "translate3d(0, 0, 0) scale(1)",
              },
            ],
            {
              duration: ENTER_DURATION_MS,
              delay,
              easing: DARKROOM_EASE,
              fill: "backwards",
            }
          );
          activeAnimationsRef.current.add(anim);
          anim.onfinish = () => activeAnimationsRef.current.delete(anim);
          anim.oncancel = () => activeAnimationsRef.current.delete(anim);
        }
      } else if (layoutChanged) {
        const prevRects = prevRectsRef.current;
        let enterStagger = 0;

        for (const id of orderedIds) {
          const el = nodeMapRef.current.get(id);
          const next = nextRects.get(id);
          if (!el || !next) continue;

          const prev = prevRects.get(id);
          if (!prev) {
            if (!isRectNearViewport(next, container)) continue;
            const delay = Math.min(enterStagger, 8) * 20;
            enterStagger += 1;
            const anim = el.animate(
              [
                {
                  opacity: 0,
                  transform: "translate3d(0, 6px, 0) scale(0.96)",
                },
                {
                  opacity: 1,
                  transform: "translate3d(0, 0, 0) scale(1)",
                },
              ],
              {
                duration: ENTER_DURATION_MS,
                delay,
                easing: DARKROOM_EASE,
                fill: "backwards",
              }
            );
            activeAnimationsRef.current.add(anim);
            anim.onfinish = () => activeAnimationsRef.current.delete(anim);
            anim.oncancel = () => activeAnimationsRef.current.delete(anim);
            continue;
          }

          if (!isRectNearViewport(prev, container) && !isRectNearViewport(next, container)) {
            continue;
          }

          const dx = prev.left - next.left;
          const dy = prev.top - next.top;
          const rawScale = next.width > 0 ? prev.width / next.width : 1;
          const clampedScale = Math.max(0.7, Math.min(1.42, rawScale));
          const hasMove = Math.abs(dx) >= 1 || Math.abs(dy) >= 1;
          const hasScale = Math.abs(clampedScale - 1) >= 0.02;

          if (!hasMove && !hasScale) continue;

          const ownerMap = latestOriginOwnerRef.current;
          if (!ownerMap.has(el)) {
            savedOriginRef.current.set(el, el.style.transformOrigin);
          }
          el.style.transformOrigin = "top left";

          const anim = el.animate(
            [
              {
                transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${clampedScale.toFixed(3)})`,
              },
              {
                transform: "translate3d(0, 0, 0) scale(1)",
              },
            ],
            {
              duration: GLIDE_DURATION_MS,
              easing: DARKROOM_EASE,
            }
          );
          ownerMap.set(el, anim);
          activeAnimationsRef.current.add(anim);
          const cleanup = () => {
            activeAnimationsRef.current.delete(anim);
            if (ownerMap.get(el) === anim) {
              el.style.transformOrigin = savedOriginRef.current.get(el) ?? "";
              ownerMap.delete(el);
              savedOriginRef.current.delete(el);
            }
          };
          anim.onfinish = cleanup;
          anim.oncancel = cleanup;
        }
      }
    }

    prevRectsRef.current = nextRects;
    prevFilterKeyRef.current = filterKey;
    prevLayoutKeyRef.current = layoutKey;
    prevIdsKeyRef.current = itemIdsKey;
  }, [containerRef, filterKey, itemIdsKey, layoutKey]);

  return { registerItemRef };
}
