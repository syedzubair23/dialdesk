// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";

const saveWorker = vi.fn(async (...args: unknown[]) => (void args, ({ ok: false as const, error: "This changed. Reload to see the latest." })));
vi.mock("@/features/workers/actions", () => ({ saveWorker }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const { WorkerDialog } = await import("@/features/workers/components/worker-dialog");

class RO { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal("ResizeObserver", RO);
polyfillSelect();
const slots = [{ id: 1, label: "Morning" }, { id: 2, label: "Afternoon" }];

describe("WorkerDialog", () => {
  afterEach(() => { cleanup(); saveWorker.mockClear(); });

  it("shows the server error inline and keeps the values", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Akram" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "03001234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Save worker" }));
    expect(await screen.findByText("This changed. Reload to see the latest.")).toBeTruthy();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Akram");
    expect((screen.getByLabelText("Phone") as HTMLInputElement).value).toBe("03001234567");
    expect(saveWorker).toHaveBeenCalledTimes(1);
  });

  it("blocks letters in the phone field", () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    const phone = screen.getByLabelText("Phone") as HTMLInputElement;
    fireEvent.change(phone, { target: { value: "03ab-12x" } });
    expect(phone.value).toBe("03-12");
    expect(phone.getAttribute("inputmode")).toBe("tel");
    expect(phone.maxLength).toBe(20);
  });

  it("shows the phone message under the field and does not save", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    const phone = screen.getByLabelText("Phone");
    fireEvent.change(phone, { target: { value: "123" } });
    fireEvent.blur(phone);
    const message = await screen.findByText("Enter a Pakistani mobile number");
    expect(message.closest("[data-slot=form-item]")?.textContent).toContain("Phone");
    expect(phone.getAttribute("aria-invalid")).toBe("true");
    expect(saveWorker).not.toHaveBeenCalled();
  });

  it("keeps the caret on the same digit when editing the middle of the CNIC", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    const id_number = screen.getByLabelText("CNIC") as HTMLInputElement;
    fireEvent.change(id_number, { target: { value: "12345-1234567-1" } });
    // Type a 9 after the third digit: the caret stays right after it.
    fireEvent.change(id_number, { target: { value: "12395-1234567-1", selectionStart: 4, selectionEnd: 4 } });
    await Promise.resolve();
    expect(id_number.value).toBe("12395-1234567-1");
    expect(id_number.selectionStart).toBe(4);
    // Backspace over the dash: the caret stays at the end of the first group instead of jumping to the end.
    fireEvent.change(id_number, { target: { value: "123951234567-1", selectionStart: 5, selectionEnd: 5 } });
    await Promise.resolve();
    expect(id_number.value).toBe("12395-1234567-1");
    expect(id_number.selectionStart).toBe(5);
  });

  it("formats the CNIC as it is typed", () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    const id_number = screen.getByLabelText("CNIC") as HTMLInputElement;
    fireEvent.change(id_number, { target: { value: "1234512345671" } });
    expect(id_number.value).toBe("12345-1234567-1");
  });

  it("shows Check the CNIC under the field on blur and does not save", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    const id_number = screen.getByLabelText("CNIC");
    fireEvent.change(id_number, { target: { value: "12345" } });
    fireEvent.blur(id_number);
    expect(await screen.findByText("Check the CNIC")).toBeTruthy();
    expect(id_number.getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Akram" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "03001234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Save worker" }));
    await vi.waitFor(() => expect(screen.getByText("Check the CNIC")).toBeTruthy());
    expect(saveWorker).not.toHaveBeenCalled();
  });

  it("saves the parsed values of a valid form", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Akram " } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "0300-1234567" } });
    fireEvent.change(screen.getByLabelText("CNIC"), { target: { value: "1234512345671" } });
    fireEvent.change(screen.getByLabelText("Daily rate"), { target: { value: "2500" } });
    fireEvent.click(screen.getByRole("button", { name: "Save worker" }));
    await vi.waitFor(() => expect(saveWorker).toHaveBeenCalledTimes(1));
    expect(saveWorker.mock.calls[0][0]).toMatchObject({
      name: "Akram", phone: "0300-1234567", id_number: "12345-1234567-1", dailyRate: 2500, slots: [],
    });
  });

  async function fill() {
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Akram" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "0300-1234567" } });
  }

  it("submits the chosen DISCO code", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    await fill();
    openSelect(screen.getByRole("combobox", { name: "DISCO" }));
    fireEvent.click(await screen.findByRole("option", { name: "LESCO" }));
    fireEvent.click(screen.getByRole("button", { name: "Save worker" }));
    await vi.waitFor(() => expect(saveWorker).toHaveBeenCalledTimes(1));
    expect(saveWorker.mock.calls[0][0]).toMatchObject({ region: "LESCO" });
  });

  it("a worker with no DISCO saves null", async () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    await fill();
    expect(screen.getByRole("combobox", { name: "DISCO" }).textContent).toContain("No DISCO");
    fireEvent.click(screen.getByRole("button", { name: "Save worker" }));
    await vi.waitFor(() => expect(saveWorker).toHaveBeenCalledTimes(1));
    expect(saveWorker.mock.calls[0][0]).toMatchObject({ region: null });
  });

  it("Mon–Sat, all slots ticks 12 boxes with 2 slots", () => {
    render(<WorkerDialog slots={slots} open onOpenChange={() => {}} />);
    expect(screen.getAllByRole("checkbox").filter((c) => c.getAttribute("aria-checked") === "true")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Mon–Sat, all slots" }));
    expect(screen.getAllByRole("checkbox").filter((c) => c.getAttribute("aria-checked") === "true")).toHaveLength(12);
  });
});
