"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-render server data every `intervalMs` and when the window regains focus. */
export function AutoRefresh({ intervalMs = 15000 }: { intervalMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    const timer = setInterval(refresh, intervalMs);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [router, intervalMs]);
  return null;
}
