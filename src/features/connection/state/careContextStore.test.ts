/**
 * CareContext store (spec §4): default is always Self; companion mode is an
 * explicit, non-persisted switch carrying the relationship snapshot; the
 * permission helper is a UX hint whose denial the server still enforces.
 */

import { useCareContextStore } from "./careContextStore";

beforeEach(() => {
  useCareContextStore.getState().exitToSelf();
});

describe("care context", () => {
  it("starts in self mode", () => {
    expect(useCareContextStore.getState().context.mode).toBe("self");
    expect(useCareContextStore.getState().hasPermission("MANAGE_CARE_TASKS")).toBe(true);
  });

  it("enters companion mode with the relationship snapshot and exits cleanly", () => {
    const store = useCareContextStore.getState();
    store.enterCompanion({
      connectionId: "c-1",
      patientId: "p-1",
      patientLabel: "بیمار تحت پوشش شما",
      permissions: ["VIEW_MEDICATIONS"],
    });

    const ctx = useCareContextStore.getState().context;
    expect(ctx.mode).toBe("companion");
    if (ctx.mode === "companion") {
      expect(ctx.patientId).toBe("p-1");
      expect(ctx.connectionId).toBe("c-1");
    }
    expect(useCareContextStore.getState().hasPermission("VIEW_MEDICATIONS")).toBe(true);
    expect(useCareContextStore.getState().hasPermission("MANAGE_CARE_TASKS")).toBe(false);

    useCareContextStore.getState().exitToSelf();
    expect(useCareContextStore.getState().context.mode).toBe("self");
  });
});
