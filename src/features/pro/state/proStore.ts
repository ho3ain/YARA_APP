import { create } from "zustand";

import type { ProEntitlement } from "../types";

/**
 * The one and only place the Profile hub learns about Salamat Pro.
 *
 * WHY A STORE AND NOT A QUERY
 * There is no subscription backend to query — no table, no endpoint, no payment
 * provider (see `src/features/pro/types.ts`). A React Query hook would have to
 * invent a URL and a fake response, which is exactly how "Pro active" bugs are
 * born. So the hub reads a *state slot* that nothing writes to in this build.
 *
 * HOW TO CONNECT THE REAL PROVIDER (the seam Profile will never depend on)
 *   1. add `billingApi.subscription(): Promise<ProEntitlement>` next to the
 *      other endpoints in `src/lib/api/endpoints/`;
 *   2. in a `useProSubscription()` query, call
 *      `useProStore.getState().setEntitlement(mapped)` on success (and keep the
 *      last value while refetching);
 *   3. clear it from `useLogout` so a signed-out session cannot show a stale
 *      plan — `clearEntitlement()` already does that.
 * No component in `src/features/account` needs to change.
 */
export const PRO_NOT_CONFIGURED: ProEntitlement = {
  status: "not_configured",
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
