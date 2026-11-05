/**
 * Permission labels — users see Persian, never a technical slug.
 *
 * The API speaks snake_case; the catalog is UPPER_SNAKE. Both must resolve.
 */

import { permissionLabel, hasPermission } from "./connectionTypes";

describe("permissionLabel", () => {
  it("resolves the catalog form", () => {
    expect(permissionLabel("VIEW_MEDICATIONS")).toBe("مشاهده داروها");
  });

  it("resolves the snake_case wire form", () => {
    expect(permissionLabel("view_medications")).toBe("مشاهده داروها");
    expect(permissionLabel("manage_care_tasks")).toBe("مدیریت وظایف مراقبتی");
  });

  it("never returns a raw snake slug for a known permission", () => {
    expect(permissionLabel("view_reminders")).not.toContain("_");
  });
});

describe("hasPermission", () => {
  it("matches across wire and catalog forms", () => {
    expect(hasPermission(["manage_care_tasks"], "MANAGE_CARE_TASKS")).toBe(true);
    expect(hasPermission(["VIEW_MEDICATIONS"], "EDIT_MEDICATIONS")).toBe(false);
  });
});
