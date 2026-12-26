import { useEffect, useRef, useState } from 'react';

/**
 * Resets a list filter, smoothly scrolls to the targeted card element,
 * and highlights it briefly when navigating from a notification.
 */
export function useFocusHighlight(
  focusId: string | null | undefined,
  focusNonce: number | undefined,
  elementIdPrefix: string,
  onResetFilter: () => void
): string | null {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const resetFilterRef = useRef(onResetFilter);
  resetFilterRef.current = onResetFilter;

  useEffect(() => {
    if (!focusId) return;
    resetFilterRef.current();
    setHighlightedId(focusId);

    const scrollTimer = window.setTimeout(() => {
      const el = document.getElementById(`${elementIdPrefix}-${focusId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const clearTimer = window.setTimeout(() => {
      setHighlightedId((prev) => (prev === focusId ? null : prev));
    }, 2800);

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [focusId, focusNonce, elementIdPrefix]);

  return highlightedId;
}
