import { create } from "zustand";

import type { ProEntitlement } from "../types";

/**
 * The one and only place the account hub learns about Yara Pro.
 *
 * CONNECTED TO THE REAL BACKEND (2026-11-07)
 * `useProEntitlementSync` reads `GET /consultation-commerce/entitlements` and
 * writes the server-derived state here. The store stays the render source so
 * the existing account components and their tests do not need to change.
 * `PRO_NOT_CONFIGURED` is only the pre-hydration / test default;
 * `PRO_NOT_ENTITLED` is the honest state when the server answers with no
 * active Pro quota. No plan name, price, expiry or renewal date is invented —
 * the backend exposes no GET for the current subscription record.
 *
 * `clearEntitlement()` must be called on session teardown so a signed-out
 * account cannot show another person's Pro state.
 */
export const PRO_NOT_CONFIGURED: ProEntitlement = {
  status: "not_configured",
  plan: null,
  current_period_end: null,
  renews_at: null,
};

/** Server answered; this account holds no active Pro quota. */
export const PRO_NOT_ENTITLED: ProEntitlement = {
  status: "not_entitled",
  plan: null,
  current_period_end: null,
  renews_at: null,
};

type ProState = {
  entitlement: ProEntitlement;
  setEntitlement: (entitlement: ProEntitlement) => void;
  clearEntitlement: () => void;
};

export const useProStore = create<ProState>((set) => ({
  entitlement: PRO_NOT_CONFIGURED,
  setEntitlement: (entitlement) => set({ entitlement }),
  clearEntitlement: () => set({ entitlement: PRO_NOT_CONFIGURED }),
}));
