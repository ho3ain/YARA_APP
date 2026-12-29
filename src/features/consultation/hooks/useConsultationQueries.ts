/**
 * Read hooks for the consultation module.
 *
 * Every query talks to a REAL endpoint of the frozen backend. There is no
 * mock, no fixture and no optimistic value: loading, error and empty states
 * are surfaced to the screens, which render them honestly.
 */

import { useQuery } from "@tanstack/react-query";

import {
  consultationCatalogApi,
  consultationCasesApi,
  consultationCommerceApi,
  consultationSubscriptionsApi,
} from "@/src/lib/api/endpoints";
import { consultationKeys } from "./queryKeys";

export function useConsultationEntitlements(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.entitlements,
    queryFn: () => consultationCommerceApi.entitlements(),
    enabled,
  });
}

export function useConsultationWallet(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.wallet,
    queryFn: () => consultationCommerceApi.wallet(),
    enabled,
  });
}

export function useConsultationWalletTransactions(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.walletTransactions,
    queryFn: () => consultationCommerceApi.walletTransactions(),
    enabled,
  });
}

export function useEmergencyNotice(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.emergencyNotice,
    queryFn: () => consultationCommerceApi.emergencyNotice(),
    enabled,
  });
}

export function useServiceInfo(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.serviceInfo,
    queryFn: () => consultationCatalogApi.serviceInfo(),
    enabled,
  });
}

export function useServiceTopics(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.topics,
    queryFn: () => consultationCatalogApi.topics(),
    enabled,
  });
}

export function useServiceIntents(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.intents,
    queryFn: () => consultationCatalogApi.intents(),
    enabled,
  });
}

export function useServiceForms(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.forms,
    queryFn: () => consultationCatalogApi.forms(),
    enabled,
  });
}

export function useServicePricing(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.pricing,
    queryFn: () => consultationCatalogApi.pricing(),
    enabled,
  });
}

export function useServiceSla(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.sla,
    queryFn: () => consultationCatalogApi.sla(),
    enabled,
  });
}

export function useServicePolicies(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.policies,
    queryFn: () => consultationCatalogApi.policies(),
    enabled,
  });
}

export function useSubscriptionPlans(enabled = true) {
  return useQuery({
    queryKey: consultationKeys.plans,
    queryFn: () => consultationSubscriptionsApi.plans(),
    enabled,
  });
}

export function useConsultationCases(
  params: { page?: number; limit?: number; status?: string } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: consultationKeys.caseList(params),
    queryFn: () => consultationCasesApi.list(params),
    enabled,
  });
}

export function useConsultationCaseDetail(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseDetail(caseId ?? ""),
    queryFn: () => consultationCasesApi.detail(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCaseMessages(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseMessages(caseId ?? ""),
    queryFn: () => consultationCasesApi.messages(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCaseTimeline(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseTimeline(caseId ?? ""),
    queryFn: () => consultationCasesApi.timeline(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCaseAssignment(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseAssignment(caseId ?? ""),
    queryFn: () => consultationCasesApi.assignment(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCasePayment(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.casePayment(caseId ?? ""),
    queryFn: () => consultationCasesApi.paymentStatus(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCaseRefund(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseRefund(caseId ?? ""),
    queryFn: () => consultationCasesApi.refundStatus(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}

export function useCaseQuota(caseId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.caseQuota(caseId ?? ""),
    queryFn: () => consultationCasesApi.caseQuotaStatus(caseId as string),
    enabled: enabled && Boolean(caseId),
  });
}


export function useServiceTypes(enabled = true) {
  return useQuery({
    queryKey: ["consultation", "catalog", "service-types"],
    queryFn: () => consultationCatalogApi.serviceTypes(),
    enabled,
  });
}

export function useServiceSubtopics(topicId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["consultation", "catalog", "subtopics", topicId ?? ""],
    queryFn: () => consultationCatalogApi.subtopics(topicId as string),
    enabled: enabled && Boolean(topicId),
  });
}

export function useCatalogItem(itemId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["consultation", "catalog", "item", itemId ?? ""],
    queryFn: () => consultationCatalogApi.catalogItem(itemId as string),
    enabled: enabled && Boolean(itemId),
  });
}
