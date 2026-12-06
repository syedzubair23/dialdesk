// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

type R = { ok: true; id: number } | { ok: false; error: string; existing?: { id: number; canOpen: boolean } };
const addLead = vi.fn(async (...args: unknown[]): Promise<R> => (void args, { ok: true, id: 7 }));
const editLead = vi.fn(async (...args: unknown[]): Promise<R> => (void args, { ok: true, id: 3 }));
const push = vi.fn();
vi.mock("@/features/leads/actions", () => ({ addLead, editLead }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
const { LeadFormDialog } = await import("@/features/leads/components/lead-form-dialog");

class RO { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal("ResizeObserver", RO);
polyfillSelect();

describe("LeadFormDialog", () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("won't add an empty lead", async () => {
    render(<LeadFormDialog open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Add lead" }));
    expect(await screen.findByText("Give at least a name, a phone or a reference")).toBeTruthy();
    expect(addLead).not.toHaveBeenCalled();
  });

  it("adds a lead with several numbers and opens it", async () => {
    render(<LeadFormDialog open onOpenChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sara" } });
    fireEvent.change(screen.getByLabelText("Phone 1"), { target: { value: "0300 1234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Add another number" }));
    fireEvent.change(screen.getByLabelText("Phone 2"), { target: { value: "+44 20 7946 0000" } });
    fireEvent.change(screen.getByLabelText("System size (kW)"), { target: { value: "12.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Add lead" }));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/leads/7"));
    expect(addLead.mock.calls[0][0]).toMatchObject({ lead: { name: "Sara", phones: ["0300 1234567", "+44 20 7946 0000"], size: 12.5, region: null } });
  });

  it("shows a duplicate with a link when the user may open it", async () => {
    addLead.mockResolvedValueOnce({ ok: false, error: "This lead is already in Dialdesk", existing: { id: 9, canOpen: true } });
    render(<LeadFormDialog open onOpenChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sara" } });
    fireEvent.click(screen.getByRole("button", { name: "Add lead" }));
    expect(await screen.findByText("This lead is already in Dialdesk")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the existing lead" }).getAttribute("href")).toBe("/leads/9");
  });

  it("lets an admin pick the owner, defaulting to the queue", async () => {
    render(<LeadFormDialog open onOpenChange={() => {}} owners={[{ id: "u1", name: "Sam" }]} />);
    expect(screen.getByRole("combobox", { name: "Owner" }).textContent).toContain("call queue");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sara" } });
    fireEvent.click(screen.getByRole("button", { name: "Add lead" }));
    await vi.waitFor(() => expect(addLead).toHaveBeenCalled());
    expect(addLead.mock.calls[0][0]).toMatchObject({ ownerId: null });
  });

  it("edits with the current values filled in and sends the version", async () => {
    const lead = { id: 3, version: 4, name: "Ali", phones: ["0300-1111111"], consumer_ref: "R1", mailing_address: null,
      site_location: "Plot 1", region: "LESCO", size: 10, source_url: null };
    render(<LeadFormDialog open onOpenChange={() => {}} lead={lead} />);
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Ali");
    expect((screen.getByLabelText("Phone 1") as HTMLInputElement).value).toBe("0300-1111111");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ali Khan" } });
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));
    await vi.waitFor(() => expect(editLead).toHaveBeenCalled());
    expect(editLead.mock.calls[0][0]).toMatchObject({ id: 3, version: 4, lead: { name: "Ali Khan", reference: "R1", region: "LESCO", size: 10 } });
  });
});
