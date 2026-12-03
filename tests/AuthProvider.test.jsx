import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthProvider from "../src/context/AuthProvider";
import { useAuth } from "../src/hooks/useAuth";

const profile = {
  fullName: "Test learner",
  email: "learner@example.invalid",
  role: "learner",
  status: true,
};

afterEach(() => vi.unstubAllGlobals());

describe("AuthProvider", () => {
  it("restores a valid session and clears it on logout", async () => {
    sessionStorage.setItem("eduLearn_token", "stored-token");
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(profile)));
    vi.stubGlobal("fetch", fetch);
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
    expect(result.current.user).toEqual(profile);
    expect(fetch).toHaveBeenCalledWith("/api/auth/me", expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer stored-token" }),
    }));

    const sessionController = result.current.session.controller;
    act(() => result.current.logout());
    expect(sessionController.signal.aborted).toBe(true);
    expect(sessionStorage.getItem("eduLearn_token")).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("keeps the stored token after a temporary profile verification failure", async () => {
    sessionStorage.setItem("eduLearn_token", "stored-token");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    const { result } = renderHook(() => useAuth(), {
      wrapper: ({ children }) => <AuthProvider>{children}</AuthProvider>,
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isAuthenticated).toBe(false);
    expect(sessionStorage.getItem("eduLearn_token")).toBe("stored-token");
    expect(result.current.notice).toMatch(/Impossible de vérifier/);
  });
});
