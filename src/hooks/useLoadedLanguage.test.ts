import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { i18nextMock, loadLanguages } = vi.hoisted(() => {
  const loadLanguages = vi.fn();

  return {
    // `isInitialized` is part of the mock because the hook refuses to load through
    // an uninitialized instance: without it, every component test in the suite
    // would attempt a real request. `true` here is the INITIALIZED case the hook
    // is written for; the guard itself is covered by the last test below.
    // `loadLanguages` must be ON the mock as well: the hook's guard treats a
    // missing loader as the uninitialized case, so an un-attached spy would make
    // this initialized mock look like a request to nowhere.
    i18nextMock: {
      store: { data: {} as Record<string, unknown> },
      isInitialized: true,
      loadLanguages,
    },
    loadLanguages,
  };
});

// The hook reads the singleton directly (D1), so this is the module to replace.
// `store.data` is reassigned per test to say what the instance already holds.
vi.mock("i18next", () => ({ default: i18nextMock }));

const { useLoadedLanguage } = await import("./useLoadedLanguage");

afterEach(() => {
  i18nextMock.store.data = {};
  i18nextMock.isInitialized = true;
  loadLanguages.mockReset();
});

describe("useLoadedLanguage", () => {
  it("answers immediately for a language the instance already holds", () => {
    i18nextMock.store.data = { de: { host: {} } };

    const { result } = renderHook(() => useLoadedLanguage("de"));

    expect(result.current).toBe("de");
    // No load is attempted: re-fetching a bundle that is present is a request
    // per render for nothing.
    expect(loadLanguages).not.toHaveBeenCalled();
  });

  it("is undefined until the load resolves, then answers with the language", async () => {
    let settle!: () => void;
    loadLanguages.mockReturnValue(
      new Promise<void>((resolve) => {
        settle = resolve;
      }),
    );

    const { result } = renderHook(() => useLoadedLanguage("de"));

    // The message renders in the fallback language for this frame — today's
    // behaviour, and the right text while nothing better exists.
    expect(result.current).toBeUndefined();
    expect(loadLanguages).toHaveBeenCalledWith("de");

    await act(async () => {
      settle();
    });

    expect(result.current).toBe("de");
  });

  it("still answers with the language when the load FAILS", async () => {
    loadLanguages.mockRejectedValue(new Error("offline"));

    const { result } = renderHook(() => useLoadedLanguage("tr"));

    // Leaving the message permanently unloaded would hide correct fallback text
    // behind a language the host explicitly asked for.
    await waitFor(() => expect(result.current).toBe("tr"));
  });

  it("loads a NEW language when the choice changes", async () => {
    loadLanguages.mockResolvedValue(undefined);

    const { result, rerender } = renderHook(
      ({ lng }: { lng: "de" | "tr" }) => useLoadedLanguage(lng),
      { initialProps: { lng: "de" as "de" | "tr" } },
    );

    await waitFor(() => expect(result.current).toBe("de"));
    expect(loadLanguages).toHaveBeenCalledTimes(1);

    rerender({ lng: "tr" });

    await waitFor(() => expect(result.current).toBe("tr"));
    expect(loadLanguages).toHaveBeenLastCalledWith("tr");
  });

  it("does not load through an UNINITIALIZED instance", async () => {
    // Every component test in this suite reaches this hook with an instance that
    // was never initialized, because none of them imports `src/i18n.tsx`.
    // Loading through one would be a request to nowhere.
    i18nextMock.isInitialized = false;

    const { result } = renderHook(() => useLoadedLanguage("de"));

    await waitFor(() => expect(result.current).toBe("de"));
    expect(loadLanguages).not.toHaveBeenCalled();
  });
});