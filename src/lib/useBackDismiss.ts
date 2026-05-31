"use client";

import { useEffect, useRef } from "react";

/**
 * Makes the phone's hardware / gesture "Back" close an in-app overlay (bottom
 * sheet, modal, chat) instead of navigating the browser back to the previous
 * page (which, from /home, lands the user on the auth screen).
 *
 * How it works: when the overlay opens we push a throwaway history entry. A
 * Back press pops that entry, firing `popstate` → we run `onClose`. If the
 * overlay is instead closed from inside the app (button / backdrop / Esc), we
 * consume our pushed entry with `history.back()` so it doesn't linger.
 */
export function useBackDismiss(open: boolean, onClose: () => void) {
  // Keep the latest onClose without re-running the effect (callers usually pass
  // a fresh inline function each render).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    let consumed = false;

    window.history.pushState({ __overlay: true }, "");

    const onPop = () => {
      // The browser already removed our entry; just close the overlay.
      consumed = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed from within the app — pop the entry we pushed so history stays
      // clean. (If Back closed it, `consumed` is already true.)
      if (!consumed) window.history.back();
    };
  }, [open]);
}
