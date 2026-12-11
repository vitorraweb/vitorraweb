import { useEffect, useState } from "react";

/* ─── Console appearance ──────────────────────────────────────────────────────
   Light, dark, or follow the computer. Stored per browser (a viewer's
   preference, not shared state); the layout resolves "system" through
   prefers-color-scheme and stamps the result on .admin-console.          */

export type ConsoleTheme = "light" | "dark" | "system";

const KEY = "vitorra_console_theme";
export const CONSOLE_THEME_EVENT = "vitorra:console-theme";

export function readConsoleTheme(): ConsoleTheme {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function writeConsoleTheme(t: ConsoleTheme): void {
  try {
    if (t === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
  } catch {
    /* private mode: the choice still applies to this page */
  }
  window.dispatchEvent(new CustomEvent<ConsoleTheme>(CONSOLE_THEME_EVENT, { detail: t }));
}

export function resolveTheme(t: ConsoleTheme): "light" | "dark" {
  if (t !== "system") return t;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/* ─── Console look ─────────────────────────────────────────────────────────────
   "site": the website's design system (default from December 2026).
   "classic": the earlier Odoo-style look, kept for a while as a fallback.   */
export type ConsoleSkin = "site" | "classic";
const SKIN_KEY = "vitorra_console_skin";
export const CONSOLE_SKIN_EVENT = "vitorra:console-skin";

export function readConsoleSkin(): ConsoleSkin {
  try {
    return localStorage.getItem(SKIN_KEY) === "classic" ? "classic" : "site";
  } catch {
    return "site";
  }
}

export function writeConsoleSkin(s: ConsoleSkin): void {
  try {
    if (s === "site") localStorage.removeItem(SKIN_KEY);
    else localStorage.setItem(SKIN_KEY, s);
  } catch {
    /* private mode: the choice still applies to this page */
  }
  window.dispatchEvent(new CustomEvent<ConsoleSkin>(CONSOLE_SKIN_EVENT, { detail: s }));
}

/** The current look, kept in step with the profile-menu choice. */
export function useConsoleSkin(): ConsoleSkin {
  const [skin, setSkin] = useState<ConsoleSkin>("site");
  useEffect(() => {
    setSkin(readConsoleSkin());
    const on = (e: Event) => setSkin((e as CustomEvent<ConsoleSkin>).detail);
    window.addEventListener(CONSOLE_SKIN_EVENT, on);
    return () => window.removeEventListener(CONSOLE_SKIN_EVENT, on);
  }, []);
  return skin;
}
