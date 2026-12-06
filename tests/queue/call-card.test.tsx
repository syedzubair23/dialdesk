// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { CallCard } from "@/features/queue/components/call-card";
import type { Lead } from "@/lib/lead";

const base: Lead = {
  id: 1, lead_key: "ref:1", consumer_ref: "24 11234 9000710", name: "Test Owner", phones: ["0300-0000001", "042-35000000"],
  mailing_address: "House 1, Lahore", site_location: "Plot 1, Lahore", region: "LESCO", size: 45, first_listed: "2018-01-17",
  last_listed: "2024-03-02", source_url: null, score: 50, status: "new", owner_id: "u1", lease_until: null,
  next_follow_up_at: null, dnc: false, wrong_number: false, version: 1,
};

describe("CallCard", () => {
  afterEach(cleanup);

  it("shows who to call and why", () => {
    render(<CallCard lead={base} />);
    expect(screen.getByRole("heading", { name: "Test Owner" })).toBeTruthy();
    expect(screen.getByText("45 kW")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Call 0300-0000001/ })[0].getAttribute("href")).toBe("tel:+923000000001");
    expect(screen.getAllByRole("link", { name: /WhatsApp/ })).toHaveLength(1);
  });

  it("call card handles missing fields", () => {
    render(<CallCard lead={{ ...base, name: null, size: null, phones: [], consumer_ref: null, mailing_address: null }} />);
    expect(screen.getByRole("heading", { name: "Name not on record" })).toBeTruthy();
    expect(screen.getByText("No phone number on record")).toBeTruthy();
    expect(screen.queryByText(/kW/)).toBeNull();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
  });
});
