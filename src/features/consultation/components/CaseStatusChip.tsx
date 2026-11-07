/** Case lifecycle badge — labels come from the frozen backend status list. */

import React from "react";

import { Chip } from "@/src/components/ui/Chip";
import { TERMINAL_CASE_STATUSES } from "../constants";
import { caseStatusLabel } from "../utils/guards";

export function CaseStatusChip({ status }: { status: string | null | undefined }) {
  const terminal = typeof status === "string" && TERMINAL_CASE_STATUSES.includes(status);
  const variant =
    status === "completed"
      ? "success"
      : status === "cancelled" || status === "refunded"
        ? "error"
        : status === "draft" || status === "awaiting_payment"
          ? "warning"
          : terminal
            ? "neutral"
            : "info";
  return <Chip label={caseStatusLabel(status)} variant={variant} size="sm" />;
}
