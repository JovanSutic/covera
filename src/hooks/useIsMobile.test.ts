import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MOBILE_MEDIA_QUERY, useIsMobile } from "./useIsMobile";

/**
 * jsdom 26.1.0 implements no `matchMedia` at all, so every test here installs one. The
 * stub is a real listener registry rather than a bare `{ matches }` object, so the
 * `change` path is exercised rather than only the initial read.
 */
function stubMatchMedia(initialMatches: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  let matches = initialMatches;

  const mql = {
    get matches() {
      return matches;
    },
    media: MOBILE_MEDIA_QUERY,
    addEventListener: (
      _: string,
      listener: (event: MediaQueryListEvent) => void,
    ) => {
      listeners.add(listener);
    },
    removeEventListener: (
      _: string,
      listener: (event: MediaQueryListEvent) => void,
    ) => {
      listeners.delete(listener);
    },
  };

  const matchMedia = vi.fn(() => mql);
  vi.stubGlobal("matchMedia", matchMedia);

  return {
    matchMedia,
    setMatches(next: boolean) {
      matches = next;
      act(() => {
        listeners.forEach((listener) =>
          listener({ matches: next } as MediaQueryListEvent),
        );
      });
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useIsMobile", () => {
  it("returns true when the viewport is below md", () => {
    stubMatchMedia(true);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  it("returns false when the viewport is at or above md", () => {
    stubMatchMedia(false);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });

  it("queries the same breakpoint the old mobile list used", () => {
    const { matchMedia } = stubMatchMedia(false);
    renderHook(() => useIsMobile());
    expect(matchMedia).toHaveBeenCalledWith("(max-width: 767px)");
  });

  it("follows a viewport change across the breakpoint", () => {
    const { setMatches } = stubMatchMedia(false);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);

    setMatches(true);
    expect(result.current).toBe(true);
  });

  it("returns false instead of throwing when matchMedia is absent", () => {
    vi.stubGlobal("matchMedia", undefined);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });
});
