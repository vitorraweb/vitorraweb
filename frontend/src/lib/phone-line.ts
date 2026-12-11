"use client";

import { useEffect, useState } from "react";
import { apiAdmin } from "@/lib/auth";

/* ─── The Vitorra phone line (Africa's Talking), as the console sees it ───────
   Whether it is connected and how many calls wait for a call-back. Fetched
   once and shared by every Call button on the page (refreshed each minute). */

export type LineState = { ready: boolean; number: string | null; to_call_back: number };

let cache: { at: number; promise: Promise<LineState> } | null = null;
const fetchLine = () => {
  if (!cache || Date.now() - cache.at > 60_000) {
    cache = { at: Date.now(), promise: apiAdmin<{ data: LineState }>("/admin/calls/line").then((r) => r.data).catch(() => ({ ready: false, number: null, to_call_back: 0 })) };
  }
  return cache.promise;
};

export function usePhoneLine(): LineState | null {
  const [line, setLine] = useState<LineState | null>(null);
  useEffect(() => { let on = true; void fetchLine().then((l) => on && setLine(l)); return () => { on = false; }; }, []);
  return line;
}

/** Ring my phone from the Vitorra number, then connect `to`. Returns the message to show. */
export async function callThroughLine(to: string): Promise<string> {
  try {
    const r = await apiAdmin<{ message: string }>("/admin/calls/dial", { method: "POST", body: JSON.stringify({ to }) });
    return r.message;
  } catch (e) {
    return e instanceof Error ? e.message : "The call could not be started.";
  }
}
