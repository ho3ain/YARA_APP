/**
 * Honest offline sync state for consultation operations (§17).
 *
 * A queued item is NEVER presented as «ثبت شد». It stays visibly pending
 * until the server confirms replay; a deterministic 4xx stays blocked with
 * its status, and a transport failure stays retryable.
 */

import React from "react";

import { Chip } from "@/src/components/ui/Chip";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";
import { useAuthStore } from "@/src/app/state/authStore";
import type { OfflineOperation } from "@/src/app/offline/offlineQueue";

type ConsultationAction = Extract<
  OfflineOperation["action"],
  "CREATE_CONSULTATION_CASE" | "SEND_CONSULTATION_MESSAGE"
>;

export function ConsultationSyncStatusChip({ action }: { action: ConsultationAction }) {
  const queue = useOfflineQueue((state) => state.queue);
  const ownerUserId = useAuthStore((state) => state.user?.user_id);

  const owned = queue.filter(
    (op) => op.ownerUserId === ownerUserId && op.action === action,
  );
  if (owned.length === 0) return null;

  const blocked = owned.filter((op) => op.blockedStatus !== undefined);
  const retrying = owned.filter(
    (op) => op.blockedStatus === undefined && op.retryCount > 0,
  );

  if (blocked.length > 0) {
    return (
      <Chip
        label={`رد دائمی توسط سرور (${blocked.length})`}
        variant="error"
        size="sm"
        accessibilityLabel="عملیات آفلاین بهصورت دائمی رد شد"
      />
    );
  }
  if (retrying.length > 0) {
    return (
      <Chip
        label={`در انتظار تلاش مجدد (${retrying.length})`}
        variant="warning"
        size="sm"
        accessibilityLabel="عملیات آفلاین در انتظار تلاش مجدد"
      />
    );
  }
  return (
    <Chip
      label={`در صف همگامسازی (${owned.length})`}
      variant="info"
      size="sm"
      accessibilityLabel="عملیات آفلاین در صف همگامسازی"
      // testID is unavailable on Chip; the label is the assertion surface.
    />
  );
}
