import { apiClient } from "../client";

/**
 * Care Handover API (backend `care-handover` module; user spec §3.3).
 *
 * A handover transfers care responsibility from one companion to another
 * with a status summary and open items. It is `pending` until the receiver
 * explicitly acknowledges — the UI must never present a sent handover as a
 * completed transfer.
 */

const PREFIX = "/care-handovers";

export type CareHandoverStatus = "pending" | "acknowledged" | "declined";

export interface CareHandover {
  id: string;
  patient_id: string;
  from_user_id: string;
  to_user_id: string;
  summary: string;
  open_items: string | null;
  status: CareHandoverStatus;
  responded_at: string | null;
  created_at: string;
}

export interface CareTeamMember {
  user_id: string;
  display_name: string | null;
}

export const careHandoversApi = {
  team: (patientId: string) =>
    apiClient
      .get<CareTeamMember[]>(`${PREFIX}/team`, { params: { patient_id: patientId } })
      .then((r) => r.data),

  list: (patientId: string) =>
    apiClient
      .get<CareHandover[]>(PREFIX, { params: { patient_id: patientId } })
      .then((r) => r.data),

  create: (body: {
    patient_id: string;
    to_user_id: string;
    summary: string;
    open_items?: string;
  }) => apiClient.post<CareHandover>(PREFIX, body).then((r) => r.data),

  acknowledge: (id: string) =>
    apiClient.post<CareHandover>(`${PREFIX}/${id}/acknowledge`, {}).then((r) => r.data),

  decline: (id: string) =>
    apiClient.post<CareHandover>(`${PREFIX}/${id}/decline`, {}).then((r) => r.data),
};
