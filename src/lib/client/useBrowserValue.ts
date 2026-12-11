"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * Reads a browser-only value (localStorage, location…) without a hydration
 * mismatch: `undefined` during server render and hydration, then the value.
 * The read must return a primitive (or a stable reference) to avoid loops.
 */
export function useBrowserValue<T extends string | number | boolean | null>(read: () => T): T | undefined {
  return useSyncExternalStore(noSubscribe, read, () => undefined);
}

/** Same as useBrowserValue, but re-reads when the URL fragment changes. */
export function useHashValue<T extends string | null>(read: () => T): T | undefined {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    read,
    () => undefined,
  );
}
