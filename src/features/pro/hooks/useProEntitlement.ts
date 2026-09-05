import { useProStore } from "../state/proStore";

/**
 * The entitlement the Pro surfaces render from.
 *
 * `isConfigured` is the honest answer to "does this product sell Pro yet?": in
 * this build it is always false, because nothing writes to the store. A component
 * must never turn that into "the user has no Pro" — the difference matters: the
 * first is a product gap, the second is a claim about a person.
 */
export function useProEntitlement() {
  const entitlement = useProStore((state) => state.entitlement);

  return {
    entitlement,
    isConfigured: entitlement.status !== "not_configured",
  };
}
