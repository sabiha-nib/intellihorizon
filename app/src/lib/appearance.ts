// Light / dark appearance for the signed-in app. The choice lives in localStorage ("ih-theme": "light" | "dark");
// with no choice the system preference is followed and kept in sync. <html data-appearance> is set before first
// paint by APPEARANCE_BOOT (inlined in __root.tsx with the CSP nonce), so the page never flashes the wrong theme.
import { useCallback, useEffect, useState } from "react";

export type Appearance = "light" | "dark";
export const APPEARANCE_KEY = "ih-theme";

/** Runs in <head> before the body renders. Kept tiny and dependency-free; any failure leaves the dark default. */
export const APPEARANCE_BOOT = `(function(){try{var t=localStorage.getItem("${APPEARANCE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.setAttribute("data-appearance",t)}catch(e){document.documentElement.setAttribute("data-appearance","dark")}})();`;

export function storedAppearance(): Appearance | null {
  try {
    const v = localStorage.getItem(APPEARANCE_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

export function systemAppearance(): Appearance {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function resolveAppearance(stored: Appearance | null, system: Appearance): Appearance {
  return stored ?? system;
}

function apply(a: Appearance) {
  document.documentElement.setAttribute("data-appearance", a);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", a === "light" ? "#F6F5F3" : "#191D23");
}

export function useAppearance(): [Appearance, (a: Appearance) => void] {
  const [value, setValue] = useState<Appearance>("dark");
  useEffect(() => {
    const current = (document.documentElement.getAttribute("data-appearance") as Appearance | null) ?? resolveAppearance(storedAppearance(), systemAppearance());
    setValue(current);
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!mq) return;
    const onChange = () => {
      if (storedAppearance()) return; // an explicit choice wins over the system
      const next = systemAppearance();
      apply(next);
      setValue(next);
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  const set = useCallback((a: Appearance) => {
    try {
      localStorage.setItem(APPEARANCE_KEY, a);
    } catch {
      /* private mode: still switch for this page */
    }
    apply(a);
    setValue(a);
  }, []);
  return [value, set];
}
