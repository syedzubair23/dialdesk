// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { polyfillSelect } from "../jobs/dom";

const items = [
  { id: 1, kind: "booking", title: "Ali booked a wash", href: "/admin/schedule?job=1", createdAt: new Date().toISOString(), read: false },
  { id: 2, kind: "lead", title: "Lead moved", href: null, createdAt: new Date().toISOString(), read: true },
];
const loadNotifications = vi.fn(async (): Promise<typeof items | null> => items);
const readNotification = vi.fn(async () => ({ ok: true }));
const readAllNotifications = vi.fn(async () => ({ ok: true }));
const push = vi.fn();
const refresh = vi.fn();
vi.mock("@/features/notifications/actions", () => ({ loadNotifications, readNotification, readAllNotifications }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
const { NotificationBell } = await import("@/features/notifications/components/notification-bell");

const open = (unread: number, variant: "popover" | "sheet" = "popover") => {
  render(<NotificationBell unread={unread} variant={variant} />);
  fireEvent.click(screen.getByRole("button", { name: /^Notifications/ }));
};

describe("NotificationBell", () => {
  beforeAll(polyfillSelect);
  afterEach(() => { cleanup(); vi.clearAllMocks(); loadNotifications.mockResolvedValue(items); });

  it("labels the button with the unread count and caps the badge", () => {
    render(<NotificationBell unread={100} variant="popover" />);
    expect(screen.getByRole("button", { name: "Notifications, 100 unread" })).toBeTruthy();
    expect(screen.getByText("99+")).toBeTruthy();
  });

  it("is just 'Notifications' with nothing unread", () => {
    render(<NotificationBell unread={0} variant="popover" />);
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
  });



  it("offers a retry when the load rejects", async () => {
    loadNotifications.mockRejectedValueOnce(new Error("boom"));
    open(1);
    expect(await screen.findByText("Couldn't load notifications")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Ali booked a wash")).toBeTruthy();
    expect(loadNotifications).toHaveBeenCalledTimes(2);
  });

  it("treats a failed load (null) as an error, not an empty list", async () => {
    loadNotifications.mockResolvedValueOnce(null);
    open(1);
    expect(await screen.findByText("Couldn't load notifications")).toBeTruthy();
    expect(screen.queryByText("Nothing new")).toBeNull();
  });

  it("loads the list once on open", async () => {
    open(1);
    expect(await screen.findByText("Ali booked a wash")).toBeTruthy();
    expect(loadNotifications).toHaveBeenCalledTimes(1);
  });

  it("marks an item read and goes to its href", async () => {
    open(1);
    fireEvent.click(await screen.findByText("Ali booked a wash"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/schedule?job=1"));
    expect(readNotification).toHaveBeenCalledWith(1);
    expect(refresh).toHaveBeenCalled();
  });

  it("still navigates when marking read rejects", async () => {
    readNotification.mockRejectedValueOnce(new Error("offline"));
    open(1);
    fireEvent.click(await screen.findByText("Ali booked a wash"));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/schedule?job=1"));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(readNotification).toHaveBeenCalledWith(1);
  });

  it("only marks read when there is no href", async () => {
    open(1);
    fireEvent.click(await screen.findByText("Lead moved"));
    await waitFor(() => expect(readNotification).toHaveBeenCalledWith(2));
    expect(push).not.toHaveBeenCalled();
  });

  it("marks all read", async () => {
    open(1);
    await screen.findByText("Ali booked a wash");
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    await waitFor(() => expect(readAllNotifications).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });

  it("says when there is nothing", async () => {
    loadNotifications.mockResolvedValue([]);
    open(0);
    expect(await screen.findByText("Nothing new")).toBeTruthy();
  });

  it("opens as a sheet on phones", async () => {
    open(1, "sheet");
    expect(await screen.findByText("Ali booked a wash")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

});
