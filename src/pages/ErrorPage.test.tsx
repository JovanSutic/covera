import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter, data } from "react-router";

import { ErrorPage } from "./ErrorPage";
import { SessionProvider } from "@/lib/router/AppContext";
import { createSessionStore } from "@/lib/router/session";
import type { AuthenticatedUser } from "@/lib/auth";

const HOST: AuthenticatedUser = {
  id: "user-host",
  email: "host@covera.test",
  role: "host",
  firstName: "Host",
  lastName: "User",
};

/**
 * The page's own tree, not a hand-rolled wrapper: `ErrorPage` renders `<Header />`, which
 * reads the session AND a query client, and it reads the route error from the router — so all
 * three providers are load-bearing. The loader throws the same `data(null, { status: 403 })`
 * the guard throws in `defineRoutes.tsx`.
 */
async function renderDenied(user: AuthenticatedUser | null) {
  const session = createSessionStore({ readUser: async () => user });
  await session.bootstrap();

  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: null,
        errorElement: <ErrorPage />,
        loader: () => {
          throw data(null, { status: 403 });
        },
      },
    ],
    { initialEntries: ["/"] },
  );

  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SessionProvider session={session}>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  );

  await screen.findByText("errorPage.forbiddenTitle");
}

describe("ErrorPage on a denied route", () => {
  it("offers the sign-in link when the visitor has no session", async () => {
    await renderDenied(null);

    // `test-setup.ts` mocks `t()` to return the key, so the accessible name IS the key.
    // The Header's own "sign in" affordance is a <button> when signed out, so the link role
    // keeps this selector unambiguous.
    const link = screen.getByRole("link", { name: "header.signIn" });

    expect(link.getAttribute("href")).toContain("/login");
  });

  it("offers the home link when the visitor is signed in with the wrong role", async () => {
    await renderDenied(HOST);

    expect(screen.queryByRole("link", { name: "header.signIn" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "errorPage.backToHome" }),
    ).toBeInTheDocument();
  });
});
