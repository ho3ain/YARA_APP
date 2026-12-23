/**
 * Converged Pro subscription surface — `GET /subscriptions/plans`,
 * `POST /subscriptions`.
 *
 * Contract source: `YARA_BACKEND/src/modules/service-case/controllers/
 * subscription-boundary.controller.ts` + `services/subscription-gateway.service.ts`
 * + `services/subscription.service.ts` + `entities/commerce.entity.ts`.
 *
 * `price_minor === null || duration_days === null` means the plan is NOT
 * sellable (`PRO_PLAN_NOT_SELLABLE`). The client must never display a made-up
 * price, duration or brand name. A purchase is only valid against a REAL,
 * server-created pending order from `POST /consultation-lifecycle/patient/checkout-intents`.
 */

import { apiClient } from "../client";

const PREFIX = "/subscriptions";

export interface ProPlan {
  plan_id: string;
  key: string;
  quota_per_period: number;
  price_minor: number | null;
  duration_days: number | null;
  currency: string;
  active: boolean;
  version: number;
  approval_status: string;
  created_at?: string;
}

export interface UserSubscription {
  subscription_id: string;
  user_id: string;
  plan_key: string;
  plan_snapshot: Record<string, unknown>;
  started_at: string;
  ends_at: string;
  quota_total: number;
  quota_used: number;
  status: string;
  created_at?: string;
}

export interface SubscribeBody {
  planKey: string;
  /** Must come from a real server-created order — never fabricated locally. */
  orderId: string;
}

export const consultationSubscriptionsApi = {
  plans: () =>
    apiClient.get<ProPlan[]>(`${PREFIX}/plans`).then((r) => r.data),

  subscribe: (body: SubscribeBody, idempotencyKey: string) =>
    apiClient
      .post<UserSubscription>(
        PREFIX,
        { planKey: body.planKey, orderId: body.orderId },
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),

  subscribeWithWallet: (planKey: string, idempotencyKey: string) =>
    apiClient
      .post<UserSubscription>(
        `${PREFIX}/wallet`,
        { planKey, idempotencyKey },
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),
};
