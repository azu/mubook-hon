/**
 * Shake an element briefly to tell the user that the action did nothing (e.g. the memo is already stocked)
 * Does nothing when the user prefers reduced motion
 */
export function shakeElement(element: HTMLElement | null | undefined): void {
    if (!element || typeof element.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    element.animate(
        [
            { transform: "translateX(0)" },
            { transform: "translateX(-6px)" },
            { transform: "translateX(6px)" },
            { transform: "translateX(-4px)" },
            { transform: "translateX(4px)" },
            { transform: "translateX(0)" }
        ],
        { duration: 300, easing: "ease-in-out" }
    );
}
