// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/next" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));
const { UserMenuSheet } = await import("@/components/shell/user-menu-sheet");
const { UserMenu } = await import("@/components/shell/user-menu");
const { NAV_ITEMS } = await import("@/components/shell/nav-items");

const admin = { id: "a", name: "Dev Admin", email: "a@x.pk", role: "admin" as const };
const caller = { ...admin, name: "Dev Caller", role: "caller" as const };
const adminPages = NAV_ITEMS.filter((i) => i.admin);

describe("phone account menu", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("gives an admin every admin page the sidebar has", async () => {
    render(<UserMenuSheet user={admin} />);
    openSelect(screen.getByRole("button", { name: /Dev/ }));
    for (const page of adminPages) {
      expect((await screen.findByRole("menuitem", { name: page.label })).getAttribute("href")).toBe(page.href);
    }
    expect(screen.getByRole("menuitem", { name: "Profile" }).getAttribute("href")).toBe("/profile");
  });

  it("gives a caller no admin pages", async () => {
    render(<UserMenuSheet user={caller} />);
    openSelect(screen.getByRole("button", { name: /Dev/ }));
    await screen.findByRole("menuitem", { name: "Profile" });
    for (const page of adminPages) expect(screen.queryByRole("menuitem", { name: page.label })).toBeNull();
  });
});

describe("sidebar account row", () => {
  afterEach(cleanup);

  it("is the link to Profile, with Sign out beside it", () => {
    render(<TooltipProvider><UserMenu user={admin} /></TooltipProvider>);
    const link = screen.getByRole("link", { name: /Dev Admin/ });
    expect(link.getAttribute("href")).toBe("/profile");
    expect(link.textContent).toContain("a@x.pk");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });
});
