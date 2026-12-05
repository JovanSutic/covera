import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RouterProvider } from "react-router";
import type { DataRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { createAppRouter } from "@/lib/router/createAppRouter";
import { createAccess } from "@/lib/router/access";
import { createSessionStore } from "@/lib/router/session";
import { adminRoutes, appRoutes, hostRoutes, outsideRoutes } from "@/lib/router/routes";
import { Shell } from "@/components/router/Shell";
import { SessionProvider, AccessProvider } from "@/lib/router/AppContext";
import { HOME_ROUTE_ID, NAV_SECTIONS } from "@/lib/helpers/homeSections";
import type { SessionState } from "@/lib/router/session";

/**
 * D25: the section anchors live in the SHARED Header, gated on the home route. These two
 * tests are the whole reason p1's Header edit is safe: one proves the anchors render on
 * `/`, the other proves no other route grew them.
 *
 * Three providers are mandatory, not ceremony (D26):
 *   - QueryClientProvider — Header calls useQueryClient()
 *   - SessionProvider     — Header calls useSession()
 *   - AccessProvider      — the router tree reads the access layer
 * Without them the header throws and the shell renders empty; that failure mode looks
 * exactly like "the anchors are missing", which is why it is written down here.
 */

function Probe() {
  return <span data-testid="probe" />;
}

async function buildRouter(initialEntry: string) {
  const state: SessionState = { status: "ready", user: null, role: null };
  const session = createSessionStore({ readUser: async () => null });
  await session.bootstrap();
  const access = createAccess(() => state);

  // Eager replacement for every lazily-imported page (D26): React.lazy renders nothing
  // synchronously in jsdom, so the header would be asserted against an empty tree.
  const eager = appRoutes.map((node) =>
    "page" in node ? { ...node, page: async () => ({ default: Probe }) } : node,
  );

  const created = createAppRouter({
    session,
    access,
    routes: [...eager, adminRoutes, hostRoutes],
    outsideRoutes,
    backstopElement: null,
    errorElement: null,
    shellElement: <Shell />,
    initialEntries: [initialEntry],
  });

  await vi.waitFor(() => expect(created.router.state.initialized).toBe(true), {
    timeout: 10_000,
  });

  return { router: created.router, session, access };
}

/** Every provider the shell's own tree needs, in the order `App.tsx` nests them. */
function Providers({
  session,
  access,
  router,
}: {
  session: ReturnType<typeof createSessionStore>;
  access: ReturnType<typeof createAccess>;
  router: DataRouter;
}) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <SessionProvider session={session}>
        <AccessProvider access={access}>
          <RouterProvider router={router} />
        </AccessProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}

describe("Header section anchors", () => {
  it("renders the home nav anchors on the home route", async () => {
    const { router, session, access } = await buildRouter("/");

    const { container } = render(
      <Providers session={session} access={access} router={router} />,
    );

    // D2: the id the gate compares against is the one the router actually assigns.
    expect(router.state.matches.at(-1)?.route.id).toBe(HOME_ROUTE_ID);

    const hrefs = [...container.querySelectorAll("header a[href^='#']")].map((a) =>
      a.getAttribute("href"),
    );

    expect(hrefs).toEqual(NAV_SECTIONS.map((section) => `#${section.id}`));
  });

  it("renders no section anchors off the home route", async () => {
    // `/nope` matches the in-shell `*` route, so the app Header renders while the route is
    // not the index route. (The plan named `/update-password`, which is an OUTSIDE route —
    // rendered without the shell, so it has no header to assert against.)
    const { router, session, access } = await buildRouter("/nope");

    const { container } = render(
      <Providers session={session} access={access} router={router} />,
    );

    expect(router.state.matches.at(-1)?.route.id).not.toBe(HOME_ROUTE_ID);
    expect(container.querySelectorAll("header a[href^='#']")).toHaveLength(0);
    // The header itself is still there — the gate hides the anchors, not the bar.
    expect(container.querySelector("header")).not.toBeNull();
    expect(screen.getByRole("button")).toBeInTheDocument();
  });
});
