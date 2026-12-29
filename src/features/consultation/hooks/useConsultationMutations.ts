/**
 * Write hooks for the consultation module.
 *
 * A FRESH `Idempotency-Key` is minted inside every mutation function (never
 * reused across attempts), matching OPS-047 and the backend's unique
 * constraint. On success the affected read caches are invalidated so the UI
 * can only ever show server-confirmed state — never an optimistic "done".
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  consultationCasesApi,
  consultationCommerceApi,
  consultationLifecycleApi,
  consultationSubscriptionsApi,
  type CreateCaseBody,
  type PaymentMethod,
} from "@/src/lib/api/endpoints";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { consultationKeys } from "./queryKeys";
import { consultationCatalogApi } from "@/src/lib/api/endpoints";

export function useCreateCaseMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCaseBody) =>
      consultationCasesApi.create(body, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.cases });
    },
  });
}

export function useSubmitCaseMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (caseId: string) =>
      consultationCasesApi.submit(caseId, newIdempotencyKey()),
    onSuccess: (_data, caseId) => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.cases });
    },
  });
}

export function useCreateOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      caseId: string;
      method: PaymentMethod;
      serviceTypeKey: "pharmacist";
    }) =>
      consultationLifecycleApi.createPendingOrder(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.entitlements });
      void qc.invalidateQueries({ queryKey: consultationKeys.wallet });
    },
  });
}

export function useSendCaseMessageMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      consultationCasesApi.sendMessage(caseId, content, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseMessages(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
    },
  });
}

export function useFollowUpReplyMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (content: string) =>
      consultationCasesApi.replyToFollowUp(caseId, content, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseMessages(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
    },
  });
}

export function useCaseFeedbackMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; comment?: string }) =>
      consultationCasesApi.feedback(caseId, body, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
    },
  });
}

export function useCancelCaseMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason?: string) =>
      consultationCasesApi.cancel(caseId, reason, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.cases });
    },
  });
}

export function useCompleteCaseMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => consultationCasesApi.complete(caseId, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.cases });
    },
  });
}

export function useRevokeConsentMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (consentId: string) =>
      consultationCasesApi.revokeConsent(caseId, consentId, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
    },
  });
}

export function useConsumeCaseQuotaMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      consultationCasesApi.consumeCaseQuota(caseId, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseQuota(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.entitlements });
    },
  });
}

export function useTopUpMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      amountMinor: number;
      paymentReference: string;
      authority?: string | null;
      signature?: string | null;
      gatewayTimestamp?: string | null;
    }) =>
      consultationCommerceApi.topUpCash({
        ...input,
        idempotencyKey: newIdempotencyKey(),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.wallet });
      void qc.invalidateQueries({ queryKey: consultationKeys.entitlements });
      void qc.invalidateQueries({ queryKey: consultationKeys.walletTransactions });
    },
  });
}

export function useViewerGrantMutation() {
  return useMutation({
    mutationFn: (input: {
      caseId: string;
      attachmentId: string;
      mimeType: string;
    }) => consultationCommerceApi.issueViewerGrant(input),
  });
}

export function useSubscribeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { planKey: string; orderId: string }) =>
      consultationSubscriptionsApi.subscribe(input, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.entitlements });
      void qc.invalidateQueries({ queryKey: consultationKeys.plans });
    },
  });
}


export function useUpdateCaseMutation(caseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { question?: string; topicId?: string | null; intentId?: string | null }) =>
      consultationCasesApi.update(caseId, body, newIdempotencyKey()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: consultationKeys.caseDetail(caseId) });
      void qc.invalidateQueries({ queryKey: consultationKeys.cases });
    },
  });
}

export function useSubscriptionDescriptorMutation() {
  return useMutation({
    mutationFn: () =>
      consultationCatalogApi.subscriptionDescriptor(newIdempotencyKey()),
  });
}
