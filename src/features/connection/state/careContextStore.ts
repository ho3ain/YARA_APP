/**
 * Care Context Store — Care Circle (spec §4 «CareContext»).
 *
 * The app has two working modes:
 *   - `self`: the account holder manages their own health (default).
 *   - `companion`: the account holder acts for one supported patient through
 *     ONE accepted Connection. The mode carries the connection id, the
 *     patient's `patient_id`, and the permission snapshot of that
 *     relationship, so every shared screen can adapt (banner, read/write
 *     affordances) without re-deriving the relationship.
 *
 * The mode is intentionally NOT persisted (mirrors the account store's
 * "Active Person is NOT persisted in V1" rule): every session starts in
 * `self`, and entering companion mode is always an explicit user action.
 * Permissions here are a UX hint only — the server re-authorizes every call
 * and a denial always wins over this snapshot.
 */

import { create } from "zustand";
import type { ConnectionPermission } from "../types/connection.types";

export type CareContext =
  | { mode: "self" }
  | {
      mode: "companion";
      connectionId: string;
      /** The supported patient's `patient_id` (care-task / recipient flows). */
      patientId: string;
      /** Display label chosen from server data; never an invented name. */
      patientLabel: string;
      permissions: ConnectionPermission[];
    };

type CareContextState = {
  context: CareContext;
  enterCompanion: (input: {
    connectionId: string;
    patientId: string;
    patientLabel: string;
    permissions: ConnectionPermission[];
  }) => void;
  exitToSelf: () => void;
  /** UX hint only — server authorization always wins. */
  hasPermission: (permission: ConnectionPermission) => boolean;
};

export const useCareContextStore = create<CareContextState>((set, get) => ({
  context: { mode: "self" },

  enterCompanion: (input) =>
    set({
      context: {
        mode: "companion",
        connectionId: input.connectionId,
        patientId: input.patientId,
        patientLabel: input.patientLabel,
        permissions: input.permissions,
      },
    }),

  exitToSelf: () => set({ context: { mode: "self" } }),

  hasPermission: (permission) => {
    const { context } = get();
    if (context.mode === "self") return true;
    return context.permissions.includes(permission);
  },
}));
