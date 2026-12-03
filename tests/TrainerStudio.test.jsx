import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import AuthProvider from "../src/context/AuthProvider";
import App from "../src/App";

const trainer = {
  fullName: "Trainer Test",
  email: "trainer@example.test",
  role: "trainer",
  status: true,
};
const makeCourse = (id, title, status) => ({
  _id: id,
  title,
  description: `${title} description`,
  category: "Web",
  level: "beginner",
  status,
  prerequisites: [],
});
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status });
const response = (data, status = 200) => json({ success: true, data }, status);

function studio(fetch) {
  sessionStorage.setItem("eduLearn_token", "trainer-token");
  vi.stubGlobal("fetch", fetch);
  return render(
    <MemoryRouter initialEntries={["/trainer/courses"]}>
      <AuthProvider><App /></AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("Trainer Studio", () => {
  it("filters owned courses by draft, published and archived status and supports course create/edit", async () => {
    const courses = [
      makeCourse("draft-1", "Draft Course", "draft"),
      makeCourse("published-1", "Published Course", "published"),
      makeCourse("archived-1", "Archived Course", "archived"),
    ];
    const fetch = vi.fn(async (url, options = {}) => {
      const method = options.method || "GET";
      if (url === "/api/auth/me") return json(trainer);
      if (url === "/api/trainer/courses" && method === "GET") return response(courses);
      if (url === "/api/courses" && method === "POST") {
        const values = JSON.parse(options.body);
        const created = makeCourse("created-1", values.title, "draft");
        created.description = values.description;
        created.category = values.category;
        courses.unshift(created);
        return response(created, 201);
      }
      if (url === "/api/courses/draft-1" && method === "PATCH") {
        const values = JSON.parse(options.body);
        const draft = courses.find((course) => course._id === "draft-1");
        Object.assign(draft, values);
        return response(draft);
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    const user = userEvent.setup();
    studio(fetch);

    await screen.findByRole("heading", { name: "Published Course" });
    expect(screen.getByRole("heading", { name: "Draft Course" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Archived Course" })).toBeVisible();
    const filter = screen.getByLabelText("Statut");
    await user.selectOptions(filter, "draft");
    expect(screen.getByRole("heading", { name: "Draft Course" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Published Course" })).not.toBeInTheDocument();
    await user.selectOptions(filter, "published");
    expect(screen.getByRole("heading", { name: "Published Course" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Draft Course" })).not.toBeInTheDocument();
    await user.selectOptions(filter, "archived");
    expect(screen.getByRole("heading", { name: "Archived Course" })).toBeVisible();
    await user.selectOptions(filter, "");

    await user.click(screen.getByRole("button", { name: "+ Nouveau cours" }));
    await user.type(screen.getByLabelText("Titre"), "New Course");
    await user.type(screen.getByLabelText("Description"), "New description");
    await user.type(screen.getByLabelText("Catégorie"), "Science");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("heading", { name: "New Course" })).toBeVisible();
    expect(screen.getByText("Cours créé.")).toBeVisible();

    const draftCard = screen.getByRole("heading", { name: "Draft Course" }).closest("article");
    await user.click(within(draftCard).getByRole("button", { name: "Modifier" }));
    const title = screen.getByLabelText("Titre");
    await user.clear(title);
    await user.type(title, "Updated Draft");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("heading", { name: "Updated Draft" })).toBeVisible();
    expect(screen.getByText("Cours modifié.")).toBeVisible();
  });

  it("builds an owned course, manages modules/resources and reads learner progress", async () => {
    const course = makeCourse("course-1", "Owned Course", "draft");
    const courses = [course];
    let modules = [];
    let resources = [];
    let nextResourceId = 1;
    const learner = { _id: "learner-1", fullName: "Alice Learner" };
    const fetch = vi.fn(async (url, options = {}) => {
      const method = options.method || "GET";
      if (url === "/api/auth/me") return json(trainer);
      if (url === "/api/trainer/courses" && method === "GET") return response(courses);
      if (url === "/api/trainer/courses/course-1/modules" && method === "GET") return response(modules);
      if (url === "/api/trainer/courses/course-1/learners" && method === "GET") {
        return response([{ _id: "enrollment-1", learner, progress: 25 }]);
      }
      if (url === "/api/modules/module-1/resources" && method === "GET") return response(resources);
      if (url === "/api/courses/course-1/modules" && method === "POST") {
        const values = JSON.parse(options.body);
        const created = { _id: "module-1", ...values };
        modules = [created];
        return response(created, 201);
      }
      if (url === "/api/modules/module-1" && method === "PATCH") {
        const values = JSON.parse(options.body);
        modules = modules.map((item) => ({ ...item, ...values }));
        return response(modules[0]);
      }
      if (url === "/api/modules/module-1/resources" && method === "POST") {
        const values = JSON.parse(options.body);
        const created = { _id: `resource-${nextResourceId++}`, ...values };
        resources = [...resources, created];
        return response(created, 201);
      }
      if (url.startsWith("/api/resources/") && method === "PATCH") {
        const values = JSON.parse(options.body);
        resources = resources.map((item) => item._id === "resource-1" ? { ...item, ...values } : item);
        return response(resources[0]);
      }
      if (url.startsWith("/api/resources/") && method === "DELETE") {
        resources = resources.filter((item) => item._id !== "resource-1");
        return response({ message: "deleted" });
      }
      if (url === "/api/trainer/courses/course-1/learners/learner-1/progress") {
        return json({ success: true, progress: 25, completedCount: 1, totalResources: 4 });
      }
      if (url.startsWith("/api/modules/") && method === "DELETE") {
        modules = [];
        return response({ message: "deleted" });
      }
      throw new Error(`Unexpected request: ${method} ${url}`);
    });
    const user = userEvent.setup();
    studio(fetch);

    await screen.findByRole("heading", { name: "Owned Course" });
    await user.click(screen.getByRole("button", { name: "Construire" }));
    await screen.findByText("Aucun module. Ajoutez le premier module ci-dessus.");
    await user.type(screen.getByLabelText("Titre", { selector: "#module-title" }), "Module One");
    await user.type(screen.getByLabelText("Description"), "Module description");
    await user.click(screen.getByRole("button", { name: "Ajouter le module" }));
    expect(await screen.findByRole("heading", { name: "Module One" })).toBeVisible();

    const order = screen.getByLabelText("Ordre Module One");
    await user.clear(order);
    await user.type(order, "2");
    await user.tab();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      "/api/modules/module-1",
      expect.objectContaining({ method: "PATCH" }),
    ));

    await user.click(screen.getByRole("button", { name: "Gérer les ressources" }));
    await screen.findByText("Aucune ressource dans ce module.");
    await user.type(screen.getByLabelText("Titre", { selector: "#resource-title" }), "Resource One");
    await user.type(screen.getByLabelText("Contenu"), "Lesson content");
    await user.click(screen.getByRole("button", { name: "Ajouter la ressource" }));
    expect(await screen.findByText("Resource One (text)")).toBeVisible();

    await user.click(screen.getAllByRole("button", { name: "Modifier" }).at(-1));
    const resourceTitle = screen.getByLabelText("Titre", { selector: "#edit-resource-title" });
    await user.clear(resourceTitle);
    await user.type(resourceTitle, "Updated Resource");
    await user.click(screen.getByRole("button", { name: "Enregistrer la ressource" }));
    expect(await screen.findByText("Updated Resource (text)")).toBeVisible();

    const resourceRow = screen.getByText("Updated Resource (text)").parentElement;
    await user.click(within(resourceRow).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(screen.queryByText("Updated Resource (text)")).not.toBeInTheDocument());
    expect(screen.getByText("Alice Learner — 25%")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Voir le détail" }));
    expect(await screen.findByText("Alice Learner : 25% (1/4 ressources)")).toBeVisible();

    const moduleCard = screen.getByRole("heading", { name: "Module One" }).closest("article");
    await user.click(within(moduleCard).getByRole("button", { name: "Modifier" }));
    expect(screen.getByLabelText("Titre", { selector: "#module-title" })).toHaveValue("Module One");
    await user.clear(screen.getByLabelText("Titre", { selector: "#module-title" }));
    await user.type(screen.getByLabelText("Titre", { selector: "#module-title" }), "Edited Module");
    await user.click(screen.getByRole("button", { name: "Enregistrer le module" }));
    expect(await screen.findByRole("heading", { name: "Edited Module" })).toBeVisible();

    await user.click(within(moduleCard).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Edited Module" })).not.toBeInTheDocument());
  });
});
