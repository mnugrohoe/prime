import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar, SidebarProvider } from "./sidebar";

// The desktop layout in a window under 768 px starts with the sidebar as icons (audit 2026-12-16 L1).
const widthIs = (narrow: boolean) =>
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({ matches: narrow, media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
  );

describe("SidebarProvider on a computer", () => {
  afterEach(() => vi.restoreAllMocks());

  it("starts as icons in a narrow window", () => {
    widthIs(true);
    const { container } = render(
      <SidebarProvider isMobile={false}>
        <Sidebar collapsible="icon">menu</Sidebar>
      </SidebarProvider>,
    );
    expect(container.querySelector("[data-slot=sidebar]")?.getAttribute("data-state")).toBe("collapsed");
  });

  it("stays open in a wide window", () => {
    widthIs(false);
    const { container } = render(
      <SidebarProvider isMobile={false}>
        <Sidebar collapsible="icon">menu</Sidebar>
      </SidebarProvider>,
    );
    expect(container.querySelector("[data-slot=sidebar]")?.getAttribute("data-state")).toBe("expanded");
  });
});
