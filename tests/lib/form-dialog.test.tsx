// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FormDialog } from "@/components/form-dialog";

afterEach(cleanup);

const base = { open: true, onOpenChange: () => {}, title: "Add thing", description: "Adds a thing." };

describe("FormDialog", () => {
  it("renders title, description, body and footer", () => {
    render(<FormDialog {...base} footer={<button type="button">Cancel</button>}><p>Body text</p></FormDialog>);
    expect(screen.getByRole("dialog", { name: "Add thing" })).toBeTruthy();
    expect(screen.getByText("Adds a thing.")).toBeTruthy();
    expect(screen.getByText("Body text")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("keeps the footer flush inside a scrolling card", () => {
    render(<FormDialog {...base} footer={<button type="button">Cancel</button>}>x</FormDialog>);
    const card = screen.getByRole("dialog");
    expect(card.className).toContain("overflow-hidden");
    expect(card.className).toContain("flex-col");
    expect(screen.getByRole("button", { name: "Cancel" }).parentElement?.className).toContain("mx-0");
  });

  it("submits through the form when onSubmit is given", () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<FormDialog {...base} onSubmit={onSubmit} footer={<button type="submit">Save</button>}>x</FormDialog>);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("sizes the scroll area so the body scrolls instead of covering the footer", () => {
    render(<FormDialog {...base} footer={<button type="button">Cancel</button>}>x</FormDialog>);
    const root = document.querySelector('[data-slot="scroll-area"]');
    const viewport = document.querySelector('[data-slot="scroll-area-viewport"]');
    for (const c of ["flex", "flex-col", "overflow-hidden", "min-h-0", "flex-1"]) expect(root?.className).toContain(c);
    for (const c of ["flex-1", "min-h-0"]) expect(viewport?.className).toContain(c);
  });
});
