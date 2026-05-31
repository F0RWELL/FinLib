"use client";

import { useEffect, useRef } from "react";

/**
 * Makes the phone's hardware / gesture "Back" close an in-app overlay (bottom
 * sheet, modal, chat) instead of navigating the browser back to the previous
 * page (which, from /home, lands the user on the auth screen).
 *
 * How it works: when the overlay opens we push a throwaway history entry. A
 * Back press pops that entry, firing `popstate` → we run `onClose`.
 *
 * Important: when the overlay is closed from inside the app, do NOT call
 * history.back() from cleanup. Many overlay buttons intentionally close the
 * sheet and then navigate/open another modal in the same click; calling Back
 * races that action and sends the user to /home or the previous route.
 */
export function useBackDismiss(open: boolean, onClose: () => void) {
  // Keep the latest onClose without re-running the effect (callers usually pass
  // a fresh inline function each render).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    window.history.pushState({ __overlay: true }, "");

    const onPop = () => {
      // The browser already removed our entry; just close the overlay.
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);

    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed from within the app: leave the duplicate same-URL entry in
      // place. It costs at most one harmless Back no-op later and avoids
      // breaking real navigation/actions triggered by the same click.
    };
  }, [open]);
}
