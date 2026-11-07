/**
 * Bridges the legacy Pro card to the REAL backend.
 *
 * The old `proStore` comment claimed «no endpoint exists». That is no longer
 * true: `/consultation-commerce/entitlements` and `/subscriptions/plans` are
 * live in the frozen backend. This hook is the ONLY runtime writer of the
 * store; it maps server facts into the existing `ProEntitlement` shape
 * WITHOUT inventing a plan name, a price, an expiry or a renewal date
 * (the backend has no GET for the current subscription record).
 *
 * Mapping (strict):
 *   - `pro_quota > 0` → `active`  (an active subscription has remaining quota)
 *   - otherwise       → `not_entitled` (backend exists, no active quota)
 *   - query failure   → keep the last value; never claim a change
 *
 * It is gated on the PATIENT role because the commerce endpoints are
 * `@Roles(PATIENT)`; another role must never trigger a 403 loop here.
 */

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "@/src/app/state/authStore";
import { PRO_NOT_ENTITLED, useProStore } from "../state/proStore";
import { consultationCommerceApi } from "@/src/lib/api/endpoints";
import type { ProEntitlement } from "../types";

export function useProEntitlementSync(): void {
  const role = useAuthStore((state) => state.user?.role);
  const status = useAuthStore((state) => state.status);
  const isPatient = status === "authenticated" && String(role) === "patient";

  const entitlements = useQuery({
    queryKey: ["pro", "entitlements-sync"],
    queryFn: () => consultationCommerceApi.entitlements(),
    enabled: isPatient,
    retry: false,
  });

  useEffect(() => {
    if (!isPatient) return;
    const data = entitlements.data;
    if (!data) return;

    const next: ProEntitlement =
      data.pro_quota > 0
        ? {
            status: "active",
            plan: null,
            current_period_end: null,
            renews_at: null,
          }
        : PRO_NOT_ENTITLED;

    const current = useProStore.getState().entitlement;
    if (
      current.status !== next.status ||
      current.plan !== next.plan ||
      current.current_period_end !== next.current_period_end ||
      current.renews_at !== next.renews_at
    ) {
      useProStore.getState().setEntitlement(next);
    }
  }, [isPatient, entitlements.data]);

  useEffect(() => {
    if (status !== "authenticated") {
      useProStore.getState().clearEntitlement();
    }
  }, [status]);
}
