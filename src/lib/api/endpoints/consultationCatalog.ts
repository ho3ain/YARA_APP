/**
 * Patient-facing service catalog — `GET /service-catalog/*`.
 *
 * Contract source: `YARA_BACKEND/src/modules/service-case/controllers/
 * service-catalog.controller.ts` and `case.service.ts#publicCatalog`.
 * Everything here is a READ. No field is invented: the catalog's own
 * `safety` object may or may not carry approved Persian notices, so the
 * caller must render only what the server actually returned.
 */

import { apiClient } from "../client";

const PREFIX = "/service-catalog";

export type CatalogRecord = Record<string, unknown>;

export interface ServiceCatalogInfo {
  service_type: CatalogRecord;
  topics: CatalogRecord[];
  intents: CatalogRecord[];
  pricing: CatalogRecord;
  sla: CatalogRecord;
  safety: CatalogRecord;
}

export interface CatalogFormsRefs {
  service_type_form: string | null;
  topic_forms: { topic_id: string; form_schema_id: string | null }[];
  intent_forms: { intent_id: string; form_schema_id: string | null }[];
}

/** `GET /service-catalog/service-info` — the whole active catalog in one read. */
export type ServiceInfoResponse = ServiceCatalogInfo;

/** `GET /service-catalog/service-types` — array (controller returns `.service_type`). */
export type ServiceTypesResponse = CatalogRecord | CatalogRecord[];

export const consultationCatalogApi = {
  serviceInfo: () =>
    apiClient
      .get<ServiceInfoResponse>(`${PREFIX}/service-info`)
      .then((r) => r.data),

  serviceTypes: () =>
    apiClient
      .get<ServiceTypesResponse>(`${PREFIX}/service-types`)
      .then((r) => r.data),

  topics: () =>
    apiClient.get<CatalogRecord[]>(`${PREFIX}/topics`).then((r) => r.data),

  subtopics: (topicId: string) =>
    apiClient
      .get<CatalogRecord[]>(
        `${PREFIX}/topics/${encodeURIComponent(topicId)}/subtopics`,
      )
      .then((r) => r.data),

  intents: () =>
    apiClient.get<CatalogRecord[]>(`${PREFIX}/intents`).then((r) => r.data),

  /**
   * `GET /service-catalog/forms` returns ONLY schema ids, never field
   * definitions. A renderer must not fabricate form fields from it.
   */
  forms: () =>
    apiClient.get<CatalogFormsRefs>(`${PREFIX}/forms`).then((r) => r.data),

  pricing: () =>
    apiClient.get<CatalogRecord>(`${PREFIX}/pricing`).then((r) => r.data),

  sla: () =>
    apiClient.get<CatalogRecord>(`${PREFIX}/sla`).then((r) => r.data),

  /** `GET /service-catalog/policies` → the catalog's `safety` object. */
  policies: () =>
    apiClient.get<CatalogRecord>(`${PREFIX}/policies`).then((r) => r.data),

  catalogItem: (id: string) =>
    apiClient
      .get<CatalogRecord>(`${PREFIX}/${encodeURIComponent(id)}`)
      .then((r) => r.data),

  /** `POST /service-catalog/service-types/subscription` — converged Pro descriptor. */
  subscriptionDescriptor: (idempotencyKey: string) =>
    apiClient
      .post<CatalogRecord>(
        `${PREFIX}/service-types/subscription`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),
};
