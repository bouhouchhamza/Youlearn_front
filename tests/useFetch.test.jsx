import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useFetch from "../src/hooks/useFetch";

describe("useFetch", () => {
  it("loads data and can be requested again", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(["first"])
      .mockResolvedValueOnce(["second"]);
    const { result } = renderHook(() => useFetch(fetcher));

    await waitFor(() => expect(result.current.data).toEqual(["first"]));
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.data).toEqual(["second"]));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("aborts an in-flight request when its fetcher changes", async () => {
    let firstSignal;
    const firstFetcher = vi.fn((signal) => {
      firstSignal = signal;
      return new Promise(() => {});
    });
    const secondFetcher = vi.fn().mockResolvedValue("ready");
    const { result, rerender } = renderHook(
      ({ fetcher }) => useFetch(fetcher),
      { initialProps: { fetcher: firstFetcher } },
    );

    await waitFor(() => expect(firstFetcher).toHaveBeenCalledOnce());
    rerender({ fetcher: secondFetcher });
    await waitFor(() => expect(result.current.data).toBe("ready"));
    expect(firstSignal.aborted).toBe(true);
  });
});
