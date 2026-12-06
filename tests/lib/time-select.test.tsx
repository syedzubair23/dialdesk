// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openSelect, polyfillSelect } from "../jobs/dom";
import { useForm } from "react-hook-form";
import { DurationSelect, DurationSelectValue } from "@/components/duration-select";
import { TimeSelect, TimeSelectValue } from "@/components/time-select";
import { Form } from "@/components/ui/form";

describe("TimeSelectValue", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("offers only quarter hours inside min and max", async () => {
    render(<TimeSelectValue aria-label="Start time" value="" onChange={() => {}} min="08:00" max="09:00" />);
    openSelect(screen.getByRole("combobox", { name: "Start time" }));
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["08:00", "08:15", "08:30", "08:45", "09:00"]);
  });

  it("reports the picked time, and an empty string for the none choice", async () => {
    const onChange = vi.fn();
    render(<TimeSelectValue aria-label="Start time" value="08:15" onChange={onChange} none="No time" />);
    openSelect(screen.getByRole("combobox", { name: "Start time" }));
    fireEvent.click(await screen.findByRole("option", { name: "08:30" }));
    expect(onChange).toHaveBeenLastCalledWith("08:30");
    openSelect(screen.getByRole("combobox", { name: "Start time" }));
    fireEvent.click(await screen.findByRole("option", { name: "No time" }));
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});

describe("DurationSelectValue", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("lists the standard durations and keeps an unusual current one", async () => {
    render(<DurationSelectValue aria-label="Duration" value="105" onChange={() => {}} />);
    expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("1 h 45 min");
    openSelect(screen.getByRole("combobox", { name: "Duration" }));
    const names = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(names).toContain("1 h 30 min");
    expect(names).toContain("1 h 45 min");
  });
});

function Harness({ start, minutes }: { start: string; minutes: string }) {
  const form = useForm({ defaultValues: { start, minutes } });
  return (
    <Form {...form}>
      <TimeSelect control={form.control} name="start" label="Start time" min="08:00" max="09:00" />
      <DurationSelect control={form.control} name="minutes" label="Duration" />
    </Form>
  );
}

describe("form-bound selects (SelectField)", () => {
  beforeAll(polyfillSelect);
  afterEach(cleanup);

  it("shows a held time outside min..max and keeps it in the list", async () => {
    render(<Harness start="06:00" minutes="105" />);
    expect(screen.getByRole("combobox", { name: "Start time" }).textContent).toBe("06:00");
    expect(screen.getByRole("combobox", { name: "Duration" }).textContent).toBe("1 h 45 min");
    openSelect(screen.getByRole("combobox", { name: "Start time" }));
    const options = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(options).toEqual(["06:00", "08:00", "08:15", "08:30", "08:45", "09:00"]);
  });
});
