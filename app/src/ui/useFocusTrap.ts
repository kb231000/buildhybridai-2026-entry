import { useEffect, useRef } from "react";
import type { RefObject } from "react";

const FOCUSABLE =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Focus trap for modal surfaces (drawer, dialogs). On open: saves the
 *  previously focused element and focuses the first focusable inside; Tab
 *  cycles within the container; on close: focus returns to the opener. */
export function useFocusTrap(active: boolean, ref: RefObject<HTMLElement | null>): void {
  const previous = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    previous.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = (): HTMLElement[] =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-disabled") !== "true",
      );

    const first = focusables()[0];
    (first ?? container).focus();

    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const firstEl = list[0];
      const lastEl = list[list.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    container.addEventListener("keydown", onKey);
    return () => {
      container.removeEventListener("keydown", onKey);
      previous.current?.focus();
    };
  }, [active, ref]);
}
