import type { MouseEvent } from "react";
import { useCanGoBack, useRouter } from "@tanstack/react-router";

/**
 * Click handler for a back arrow: returns to the screen the user came from.
 * The link's own destination stays as the fallback when the screen was opened directly.
 */
export function useGoBack() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (event: MouseEvent) => {
    if (!canGoBack || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    router.history.back();
  };
}
