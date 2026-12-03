import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "../src/App";
import AuthProvider from "../src/context/AuthProvider";

const profile = {
  fullName: "Learner Test",
  email: "learner@example.test",
  role: "learner",
  status: true,
};
const firstModule = {
  _id: "module-1",
  title: "Module 1",
  status: "in-progress",
  resources: [{ _id: "resource-1", title: "Lesson 1", type: "text", order: 1, completed: false }],
};
const lockedModule = {
  _id: "module-2",
  title: "Module 2",
  status: "locked",
  resources: [],
};
const progressedFirstModule = {
  ...firstModule,
  status: "completed",
  resources: [{ ...firstModule.resources[0], completed: true }],
};
const progressedSecondModule = {
  _id: "module-2",
  title: "Module 2",
  status: "in-progress",
  resources: [{ _id: "resource-2", title: "Lesson 2", type: "text", order: 1, completed: false }],
};
const progress = (modules, percentage = 0) => ({ success: true, progress: percentage, modules });
const json = (body) => new Response(JSON.stringify(body), { status: 200 });

function renderPlayer(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("Learning Player", () => {
  it("blocks a direct route to a locked module and restores that state after refresh", async () => {
    sessionStorage.setItem("eduLearn_token", "stored-token");
    const fetch = vi.fn()
      .mockResolvedValueOnce(json(profile))
      .mockResolvedValueOnce(json(progress([firstModule, lockedModule])));
    vi.stubGlobal("fetch", fetch);

    const firstRender = renderPlayer("/learn/course-1/modules/module-2");
    expect(await screen.findByRole("heading", { name: "Module verrouillé" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Afficher la ressource" })).not.toBeInTheDocument();

    firstRender.unmount();
    fetch
      .mockResolvedValueOnce(json(profile))
      .mockResolvedValueOnce(json(progress([firstModule, lockedModule])));
    renderPlayer("/learn/course-1/modules/module-2");

    expect(await screen.findByRole("heading", { name: "Module verrouillé" })).toBeVisible();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(4));
  });

  it("refetches server progress after completion and uses it after refresh", async () => {
    sessionStorage.setItem("eduLearn_token", "stored-token");
    const fetch = vi.fn()
      .mockResolvedValueOnce(json(profile))
      .mockResolvedValueOnce(json(progress([firstModule, lockedModule])))
      .mockResolvedValueOnce(json({ success: true, progress: 50 }))
      .mockResolvedValueOnce(json(progress([progressedFirstModule, progressedSecondModule])));
    vi.stubGlobal("fetch", fetch);
    const user = userEvent.setup();

    const firstRender = renderPlayer("/learn/course-1/modules/module-1");
    await screen.findByRole("heading", { name: "Module 1" });
    await user.click(screen.getByRole("button", { name: "Marquer comme terminée" }));
    expect(await screen.findByRole("link", { name: "Module 2 — in-progress" })).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Module 2 — in-progress" }));
    expect(await screen.findByRole("heading", { name: "Module 2" })).toBeVisible();

    firstRender.unmount();
    fetch
      .mockResolvedValueOnce(json(profile))
      .mockResolvedValueOnce(json(progress([progressedFirstModule, progressedSecondModule], 50)));
    renderPlayer("/learn/course-1");

    expect(await screen.findByRole("heading", { name: "Module 2" })).toBeVisible();
    expect(screen.getByText("Progression : 50%")).toBeVisible();
    expect(await screen.findByRole("heading", { name: "Lesson 2" })).toBeVisible();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(6));
  });
});
