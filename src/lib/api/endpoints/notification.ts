import { apiClient } from "../client";

const NOTIFICATION_PREFIX = "/notifications";

export interface NotificationEntity {
  notification_id: string;
  user_id: string;
  custom_subject: string | null;
  custom_body: string | null;
  status: string; // PENDING, SENT, DELIVERED, FAILED, READ, CANCELED
  type: string; // REMINDER, ESCALATION, SYSTEM, MARKETING
  read_at: string | null;
  created_at: string;
  metadata: Record<string, any> | null;
}

export const notificationApi = {
  getUnreadCount: () =>
    apiClient
      .get<number>(`${NOTIFICATION_PREFIX}/unread-count`)
      .then((r) => r.data),

  // Paginates via page & limit
  listNotifications: (page = 1, limit = 20) =>
    apiClient
      .get<{ data: NotificationEntity[]; total: number }>(`${NOTIFICATION_PREFIX}`, {
        params: { page, limit },
      })
      .then((r) => r.data),

  markAsRead: (id: string) =>
    apiClient
      .put<NotificationEntity>(`${NOTIFICATION_PREFIX}/${id}/read`)
      .then((r) => r.data),
};
