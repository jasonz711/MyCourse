"use client";

import { useEffect } from "react";

/**
 * Lands the visitor on the requested hash section (e.g. /#courses) after a
 * client-side navigation. Some homepage sections stream in behind <Suspense>,
 * so the browser's own fragment scroll can fire before the target exists —
 * retry briefly until it mounts.
 */
export function ScrollToHash() {
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    let attempts = 0;
    const tryScroll = () => {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView();
        return;
      }
      if (++attempts < 40) window.setTimeout(tryScroll, 50);
    };
    tryScroll();
  }, []);

  return null;
}
